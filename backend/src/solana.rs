use std::collections::HashSet;
use std::time::Duration;

use reqwest::Client;
use serde_json::{json, Value};

use crate::error::ApiError;
use crate::types::OnchainData;

const SPL_TOKEN_PROGRAM: &str = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN_2022_PROGRAM: &str = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
const SYSTEM_PROGRAM: &str = "11111111111111111111111111111111";

/// Known burn addresses and DEX/AMM pool authorities to exclude from top-10 concentration.
const EXCLUDED_OWNERS: &[&str] = &[
    "11111111111111111111111111111111",
    "1nc1nerator11111111111111111111111111111111",
    // Raydium Authority V4
    "5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1",
    // Raydium CPMM / CLMM / LaunchLab common authorities
    "GpMZbSM2GgvTKHJirzeGfMFoaZ8UR2X7F4v8vHTvxFbL",
    // Orca Whirlpool / Token Swap
    "whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc",
    // Meteora
    "LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo",
    // Pump.fun
    "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P",
    "39azUYFWPz3VHgKCf3VChUwbpURdCHRxjWVowf5jUJjg",
];

#[derive(Debug, Clone)]
pub struct MintAnalysis {
    pub data: OnchainData,
    pub dangerous_t22_extensions: Vec<String>,
}

async fn rpc_call(client: &Client, rpc_url: &str, method: &str, params: Value) -> Result<Value, ApiError> {
    let body = json!({
        "jsonrpc": "2.0",
        "id": 1,
        "method": method,
        "params": params
    });

    let resp = client
        .post(rpc_url)
        .timeout(Duration::from_secs(6))
        .json(&body)
        .send()
        .await
        .map_err(|e| {
            // Never expose the RPC URL (it may contain a private Helius API key)
            if e.is_timeout() {
                ApiError::RpcError("RPC request timed out".to_string())
            } else {
                ApiError::RpcError("Upstream RPC connection failed".to_string())
            }
        })?;

    if !resp.status().is_success() {
        return Err(ApiError::RpcError(format!(
            "RPC returned HTTP {}",
            resp.status()
        )));
    }

    let json_resp: Value = resp
        .json()
        .await
        .map_err(|e| ApiError::RpcError(format!("Invalid RPC JSON: {e}")))?;

    if let Some(err) = json_resp.get("error") {
        return Err(ApiError::RpcError(format!("RPC error: {err}")));
    }

    json_resp
        .get("result")
        .cloned()
        .ok_or_else(|| ApiError::RpcError("Missing result field in RPC response".to_string()))
}

pub async fn analyze_mint(
    client: &Client,
    rpc_url: &str,
    mint: &str,
) -> Result<MintAnalysis, ApiError> {
    let (mint_res, largest_res) = tokio::join!(
        get_mint_info(client, rpc_url, mint),
        get_largest_token_accounts(client, rpc_url, mint)
    );

    let mint_info = mint_res?;
    let largest_accounts = largest_res.unwrap_or_default();

    let total_supply_raw: f64 = mint_info.supply.parse::<f64>().unwrap_or(0.0);
    let top10_pct = if total_supply_raw > 0.0 && !largest_accounts.is_empty() {
        compute_top10_pct(client, rpc_url, &largest_accounts, total_supply_raw).await
    } else {
        0.0
    };

    Ok(MintAnalysis {
        data: OnchainData {
            supply: mint_info.supply,
            decimals: mint_info.decimals,
            mint_authority: mint_info.mint_authority,
            freeze_authority: mint_info.freeze_authority,
            program: mint_info.program,
            top10_pct: (top10_pct * 10.0).round() / 10.0,
            extensions: mint_info.extensions,
        },
        dangerous_t22_extensions: mint_info.dangerous_extensions,
    })
}

struct ParsedMintInfo {
    supply: String,
    decimals: u8,
    mint_authority: Option<String>,
    freeze_authority: Option<String>,
    program: String,
    extensions: Vec<String>,
    dangerous_extensions: Vec<String>,
}

async fn get_mint_info(
    client: &Client,
    rpc_url: &str,
    mint: &str,
) -> Result<ParsedMintInfo, ApiError> {
    let result = rpc_call(
        client,
        rpc_url,
        "getAccountInfo",
        json!([mint, { "encoding": "jsonParsed" }]),
    )
    .await?;

    let value = result
        .get("value")
        .and_then(|v| if v.is_null() { None } else { Some(v) })
        .ok_or_else(|| ApiError::InvalidMint("Mint account not found on Solana".to_string()))?;

    let owner_program = value
        .get("owner")
        .and_then(|v| v.as_str())
        .unwrap_or(SPL_TOKEN_PROGRAM);

    let program = if owner_program == TOKEN_2022_PROGRAM {
        "token-2022".to_string()
    } else if owner_program == SPL_TOKEN_PROGRAM {
        "spl-token".to_string()
    } else {
        return Err(ApiError::InvalidMint(format!(
            "Account is not an SPL Token mint (owner: {owner_program})"
        )));
    };

    let parsed = value
        .pointer("/data/parsed")
        .ok_or_else(|| ApiError::InvalidMint("Account data is not parsed SPL mint".to_string()))?;

    let account_type = parsed.get("type").and_then(|v| v.as_str()).unwrap_or("");
    if account_type != "mint" {
        return Err(ApiError::InvalidMint(format!(
            "Account is '{account_type}', expected 'mint'"
        )));
    }

    let info = parsed
        .get("info")
        .ok_or_else(|| ApiError::InvalidMint("Missing mint info".to_string()))?;

    let supply = info
        .get("supply")
        .and_then(|v| v.as_str())
        .unwrap_or("0")
        .to_string();
    let decimals = info.get("decimals").and_then(|v| v.as_u64()).unwrap_or(0) as u8;
    let mint_authority = info
        .get("mintAuthority")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());
    let freeze_authority = info
        .get("freezeAuthority")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    let mut extensions = Vec::new();
    let mut dangerous_extensions = Vec::new();

    if let Some(ext_arr) = info.get("extensions").and_then(|v| v.as_array()) {
        for ext in ext_arr {
            if let Some(ext_name) = ext.get("extension").and_then(|v| v.as_str()) {
                extensions.push(ext_name.to_string());
                match ext_name {
                    "permanentDelegate" => {
                        let has_delegate = ext
                            .pointer("/state/delegate")
                            .and_then(|v| v.as_str())
                            .is_some();
                        if has_delegate {
                            dangerous_extensions.push("permanentDelegate".to_string());
                        }
                    }
                    "transferHook" => {
                        let has_hook = ext
                            .pointer("/state/programId")
                            .and_then(|v| v.as_str())
                            .is_some();
                        if has_hook {
                            dangerous_extensions.push("transferHook".to_string());
                        }
                    }
                    "transferFeeConfig" => {
                        let newer_bps = ext
                            .pointer("/state/newerTransferFee/transferFeeBasisPoints")
                            .and_then(|v| v.as_u64())
                            .unwrap_or(0);
                        let older_bps = ext
                            .pointer("/state/olderTransferFee/transferFeeBasisPoints")
                            .and_then(|v| v.as_u64())
                            .unwrap_or(0);
                        let max_bps = newer_bps.max(older_bps);
                        // Flag transfer fees > 1% (100 bps)
                        if max_bps > 100 {
                            dangerous_extensions.push(format!(
                                "transferFeeConfig ({:.2}%)",
                                max_bps as f64 / 100.0
                            ));
                        }
                    }
                    _ => {}
                }
            }
        }
    }

    Ok(ParsedMintInfo {
        supply,
        decimals,
        mint_authority,
        freeze_authority,
        program,
        extensions,
        dangerous_extensions,
    })
}

struct TokenAccountAmount {
    address: String,
    amount_raw: f64,
}

async fn get_largest_token_accounts(
    client: &Client,
    rpc_url: &str,
    mint: &str,
) -> Result<Vec<TokenAccountAmount>, ApiError> {
    let result = rpc_call(client, rpc_url, "getTokenLargestAccounts", json!([mint])).await?;
    let list = result
        .get("value")
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();

    let mut out = Vec::new();
    for item in list {
        if let (Some(addr), Some(amt_str)) = (
            item.get("address").and_then(|v| v.as_str()),
            item.get("amount").and_then(|v| v.as_str()),
        ) {
            let amount_raw = amt_str.parse::<f64>().unwrap_or(0.0);
            if amount_raw > 0.0 {
                out.push(TokenAccountAmount {
                    address: addr.to_string(),
                    amount_raw,
                });
            }
        }
    }
    Ok(out)
}

/// Resolves the owner of each token account via `getMultipleAccounts`, then checks
/// those owner accounts to exclude burn addresses, known DEX authorities, and
/// program-owned pool accounts.
async fn compute_top10_pct(
    client: &Client,
    rpc_url: &str,
    accounts: &[TokenAccountAmount],
    total_supply_raw: f64,
) -> f64 {
    let addresses: Vec<&str> = accounts.iter().map(|a| a.address.as_str()).collect();
    let token_accounts_res = rpc_call(
        client,
        rpc_url,
        "getMultipleAccounts",
        json!([addresses, { "encoding": "jsonParsed" }]),
    )
    .await;

    let mut owners: Vec<Option<String>> = vec![None; accounts.len()];
    if let Ok(res) = token_accounts_res {
        if let Some(vals) = res.get("value").and_then(|v| v.as_array()) {
            for (idx, val) in vals.iter().enumerate() {
                if idx < owners.len() {
                    owners[idx] = val
                        .pointer("/data/parsed/info/owner")
                        .and_then(|v| v.as_str())
                        .map(|s| s.to_string());
                }
            }
        }
    }

    // Collect unique non-empty owners to check if any are program-owned or executable
    let unique_owners: Vec<String> = owners
        .iter()
        .flatten()
        .cloned()
        .collect::<HashSet<_>>()
        .into_iter()
        .collect();

    let mut program_owned_or_exec: HashSet<String> = HashSet::new();
    if !unique_owners.is_empty() {
        if let Ok(owner_res) = rpc_call(
            client,
            rpc_url,
            "getMultipleAccounts",
            json!([unique_owners, { "encoding": "base64" }]),
        )
        .await
        {
            if let Some(vals) = owner_res.get("value").and_then(|v| v.as_array()) {
                for (idx, val) in vals.iter().enumerate() {
                    if val.is_null() {
                        continue;
                    }
                    let acc_owner = val.get("owner").and_then(|v| v.as_str()).unwrap_or("");
                    let executable = val.get("executable").and_then(|v| v.as_bool()).unwrap_or(false);
                    if executable || (!acc_owner.is_empty() && acc_owner != SYSTEM_PROGRAM) {
                        if let Some(owner_pubkey) = unique_owners.get(idx) {
                            program_owned_or_exec.insert(owner_pubkey.clone());
                        }
                    }
                }
            }
        }
    }

    let excluded_set: HashSet<&str> = EXCLUDED_OWNERS.iter().copied().collect();

    let mut holder_amounts: Vec<f64> = Vec::new();
    for (idx, acc) in accounts.iter().enumerate() {
        if let Some(owner) = &owners[idx] {
            if excluded_set.contains(owner.as_str()) || program_owned_or_exec.contains(owner) {
                continue;
            }
        }
        holder_amounts.push(acc.amount_raw);
    }

    holder_amounts.sort_by(|a, b| b.partial_cmp(a).unwrap_or(std::cmp::Ordering::Equal));
    let top10_sum: f64 = holder_amounts.into_iter().take(10).sum();
    (top10_sum / total_supply_raw) * 100.0
}
