use anchor_lang::prelude::*;

declare_id!("So1ub1umReg1stry111111111111111111111111111");

#[program]
pub mod solubium_registry {
    use super::*;

    /// Initializes the global Solubium IA registry config with an authorized auditor authority.
    pub fn initialize_registry(ctx: Context<InitializeRegistry>) -> Result<()> {
        let config = &mut ctx.accounts.config;
        config.authority = ctx.accounts.authority.key();
        config.total_audits = 0;
        config.bump = ctx.bumps.config;
        Ok(())
    }

    /// Updates the authorized auditor key (admin-only).
    pub fn update_authority(ctx: Context<UpdateAuthority>, new_authority: Pubkey) -> Result<()> {
        ctx.accounts.config.authority = new_authority;
        Ok(())
    }

    /// Records or updates a deterministic Solubium IA risk attestation for a Solana token mint.
    pub fn record_audit(
        ctx: Context<RecordAudit>,
        score: u8,
        level: u8,
        findings_hash: [u8; 32],
    ) -> Result<()> {
        require!(score <= 100, SolubiumError::InvalidScore);
        require!(level <= 3, SolubiumError::InvalidRiskLevel);

        let clock = Clock::get()?;
        let config = &mut ctx.accounts.config;
        let attestation = &mut ctx.accounts.attestation;

        if attestation.mint == Pubkey::default() {
            config.total_audits = config.total_audits.saturating_add(1);
        }

        attestation.mint = ctx.accounts.mint.key();
        attestation.auditor = ctx.accounts.authority.key();
        attestation.score = score;
        attestation.level = level;
        attestation.findings_hash = findings_hash;
        attestation.updated_at = clock.unix_timestamp;
        attestation.bump = ctx.bumps.attestation;

        emit!(AuditRecorded {
            mint: attestation.mint,
            auditor: attestation.auditor,
            score,
            level,
            findings_hash,
            updated_at: attestation.updated_at,
        });

        Ok(())
    }
}

#[derive(Accounts)]
pub struct InitializeRegistry<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + RegistryConfig::INIT_SPACE,
        seeds = [b"registry_config"],
        bump
    )]
    pub config: Account<'info, RegistryConfig>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateAuthority<'info> {
    #[account(
        mut,
        seeds = [b"registry_config"],
        bump = config.bump,
        has_one = authority @ SolubiumError::Unauthorized
    )]
    pub config: Account<'info, RegistryConfig>,
    pub authority: Signer<'info>,
}

#[derive(Accounts)]
pub struct RecordAudit<'info> {
    #[account(
        mut,
        seeds = [b"registry_config"],
        bump = config.bump,
        has_one = authority @ SolubiumError::Unauthorized
    )]
    pub config: Account<'info, RegistryConfig>,
    /// CHECK: Verified as the target SPL / Token-2022 mint address via PDA seed derivation.
    pub mint: UncheckedAccount<'info>,
    #[account(
        init_if_needed,
        payer = authority,
        space = 8 + TokenAttestation::INIT_SPACE,
        seeds = [b"attestation", mint.key().as_ref()],
        bump
    )]
    pub attestation: Account<'info, TokenAttestation>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[account]
#[derive(InitSpace)]
pub struct RegistryConfig {
    pub authority: Pubkey,
    pub total_audits: u64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct TokenAttestation {
    pub mint: Pubkey,
    pub auditor: Pubkey,
    pub score: u8,
    pub level: u8, // 0 = LOW, 1 = MEDIUM, 2 = HIGH, 3 = CRITICAL
    pub findings_hash: [u8; 32],
    pub updated_at: i64,
    pub bump: u8,
}

#[event]
pub struct AuditRecorded {
    pub mint: Pubkey,
    pub auditor: Pubkey,
    pub score: u8,
    pub level: u8,
    pub findings_hash: [u8; 32],
    pub updated_at: i64,
}

#[error_code]
pub enum SolubiumError {
    #[msg("Only the authorized Solubium IA authority can perform this action.")]
    Unauthorized,
    #[msg("Risk score must be between 0 and 100.")]
    InvalidScore,
    #[msg("Risk level must be 0 (LOW), 1 (MEDIUM), 2 (HIGH), or 3 (CRITICAL).")]
    InvalidRiskLevel,
}
