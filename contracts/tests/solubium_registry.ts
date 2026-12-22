import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";
import { createHash } from "crypto";

describe("solubium_registry", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.SolubiumRegistry as Program;

  it("initializes registry and records an audit attestation", async () => {
    const [configPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("registry_config")],
      program.programId
    );

    await program.methods
      .initializeRegistry()
      .accounts({
        config: configPda,
        authority: provider.wallet.publicKey,
      })
      .rpc();

    const bonkMint = new PublicKey("DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263");
    const [attestationPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("attestation"), bonkMint.toBuffer()],
      program.programId
    );

    const hash = Array.from(createHash("sha256").update("BONK_AUDIT_V1").digest());

    await program.methods
      .recordAudit(10, 0, hash)
      .accounts({
        config: configPda,
        mint: bonkMint,
        attestation: attestationPda,
        authority: provider.wallet.publicKey,
      })
      .rpc();
  });
});
