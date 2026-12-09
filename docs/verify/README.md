# Verify the Antex mainnet contract on the Arc explorer

The explorer's API blocks scripts, so verification is done through its web form. The creation bytecode on chain matches `forge build` exactly (tx `0x49a52777bb5d8be980b82aa307c8bd8d320fbb8ce2f86af74eb4958b02b66d0b`).

1. Open https://explorer.arc.io/address/0x17e1835B6af8FaDB2D581a4b3CEE86c8796D4212?tab=contract and click **Verify & publish**.
2. Verification method: **Solidity (Standard JSON input)**.
3. Contract name: `contracts/Tenor.sol:Tenor` (if a plain name is asked for, `Tenor`).
4. Compiler: **v0.8.28** (`0.8.28+commit.7893614a`).
5. Upload `Tenor.standard-input.json` from this folder.
6. Constructor arguments: usually filled in automatically. If asked, paste the contents of `constructor-args.txt`.
7. Click **Verify & publish**.

Regenerate the input with `forge verify-contract 0x17e1835B6af8FaDB2D581a4b3CEE86c8796D4212 contracts/Tenor.sol:Tenor --show-standard-json-input`.
