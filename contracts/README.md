# Solubium IA — Solana Smart Contract (`solubium_registry`)

Programa Anchor para registrar en la blockchain de Solana las atestaciones deterministas de riesgo generadas por Solubium IA (puntaje `0–100`, nivel `0–3` y hash SHA-256 de hallazgos por cada `mint`).

## Comandos para compilar y desplegar

1. **Instalar herramientas (si aún no las tienes):**
   - Rust (`rustup`), Solana CLI (`solana --version`) y Anchor CLI (`anchor --version`).
2. **Configurar Devnet y wallet:**
   ```bash
   solana config set --url devnet
   solana-keygen new --no-bip39-passphrase -o ~/.config/solana/id.json
   solana airdrop 2
   ```
3. **Compilar y sincronizar Program ID:**
   ```bash
   cd contracts
   anchor build
   anchor keys sync
   anchor build
   ```
4. **Desplegar en Devnet (o Mainnet):**
   ```bash
   anchor deploy --provider.cluster devnet
   ```
5. **Ejecutar pruebas:**
   ```bash
   anchor test
   ```
