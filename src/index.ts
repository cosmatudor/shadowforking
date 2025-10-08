import { Account, Address, ProxyNetworkProvider, Transaction, Token, SmartContractQuery } from "@multiversx/sdk-core";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { writeFileSync, readFileSync, existsSync } from 'fs';
import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';
import data from '../utk-voting-power.json' with { type: 'json' };

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const customProxy = new ProxyNetworkProvider("https://proxy-shadowfork-four.elrond.ro");

const filePath = join(__dirname, "../alice.pem");
const sender = await Account.newFromPem(filePath);

const conversionContract = Address.newFromBech32("erd1qqqqqqqqqqqqqpgqdc60rgndh94tw38xknd9gp5epkv8c2c78uqqvfhfzd");
const stakingContract = Address.newFromBech32("erd1qqqqqqqqqqqqqpgqn48xakh0pzruq58pl47xdfmc9tz7wsht8uqq45k42e");
const bridgeContract = Address.newFromBech32("erd1qqqqqqqqqqqqqpgq86kw4g2nuvfrstyudu3jyqwxq83k6pc08uqqnfc3qn");

const XMNToken = "XMN-ebb497";
const LKXMNToken = "LKXMN-ebb497";
const UTKToken = "UTK-2f80e9";

interface VotingPowerBreakdown {
  utk: {
    raw_balance: string;
    voting_power: string;
    multiplier: string;
  };
  sutk: {
    raw_balance: string;
    voting_power: string;
    multiplier: string;
  };
  hutk: {
    raw_balance: string;
    voting_power: string;
    multiplier: string;
  };
  guilds: {
    raw_balances: Record<string, string>;
    total: string;
    voting_power: string;
    multiplier: string;
  };
  defi: {
    raw_balances: Record<string, string>;
    total_raw_balance: string;
    utk_unwrapped: string;
    voting_power: string;
    multiplier: string;
  };
  metastaking: {
    raw_balances: Record<string, string>;
    total_raw_balance: string;
    utk_unwrapped: string;
    voting_power: string;
    multiplier: string;
  };
  xoxno: {
    xoxno_tokens: string;
    xoxno_supplied: string;
    total_balance: string;
    voting_power: string;
    multiplier: string;
  };
}

interface AddressData {
  address: string;
  total_voting_power: string;
  voting_power_breakdown: VotingPowerBreakdown;
}

function decimalToHex(value: string | bigint): string {
  let hex = BigInt(value).toString(16);

  if (hex.length % 2 !== 0) {
    hex = "0" + hex;
  }

  return hex;
}

function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function getTokenBalanceOfAccount(address: string, tokenIdentifier: string): Promise<bigint> {
    const account = Address.newFromBech32(address);
    let token = new Token({ identifier: tokenIdentifier }); 
    let tokenOnNetwork = await customProxy.getTokenOfAccount(account, token);
    return tokenOnNetwork.amount;
}

function saveKeypairToJson(
    keypair: Ed25519Keypair, 
    mvxAddress: string, 
    utkAmount: bigint, 
    isBoosted: boolean, 
    filename: string = 'sui_keypairs.json'
) {
    let data: any[] = [];
    
    if (existsSync(filename)) {
        const fileContent = readFileSync(filename, 'utf-8');
        data = JSON.parse(fileContent);
    }
    
    data.push({
        mvxAddress: mvxAddress,
        suiAddress: keypair.getPublicKey().toSuiAddress(),
        privateKey: Buffer.from(keypair.getSecretKey()).toString('hex'),
        publicKey: keypair.getPublicKey().toBase64(),
        UTK_input: utkAmount ? utkAmount.toString() : "N/A",
        boosted: isBoosted,
    });
    
    writeFileSync(filename, JSON.stringify(data, null, 2));
}


async function sendConversionTransaction(tokenIdentifier: string, amount: string, impersonatedSenderAddress: string) {
    try {
        const impersonatedSender = Address.newFromBech32(impersonatedSenderAddress);
        const impersonatedSenderAccount = await customProxy.getAccount(impersonatedSender);
        const endpoint = Buffer.from("convert").toString("hex");
        const inputTokenHex = Buffer.from(UTKToken).toString("hex");
        const outputTokenHex = Buffer.from(tokenIdentifier).toString("hex");
        const amountHex = decimalToHex(amount);

        const dataPayload = `ESDTTransfer@${inputTokenHex}@${amountHex}@${endpoint}@${outputTokenHex}`;

        const tx = new Transaction({
            nonce: impersonatedSenderAccount.nonce,
            receiver: conversionContract,
            sender: impersonatedSender,
            gasLimit: 5000000n,
            chainID: "1",
            version: 1,
            data: Buffer.from(dataPayload, 'utf8'),
        });

        tx.signature = await sender.signTransaction(tx);

        console.log("sending tx...");
        const txHash = await customProxy.sendTransaction(tx);

        await customProxy.awaitTransactionCompleted(txHash);
        console.log("\n✅Tx sent successfuly!");
        console.log("tx hash:", txHash);

        const explorerBaseUrl = "https://testnet-tc-shadowfork-four.internal-explorer.multiversx.com/transactions";
        const explorerUrl = `${explorerBaseUrl}/${txHash}`;
        console.log(`🔗 View on Explorer: ${explorerUrl}\n`);

    } catch (error) {
        console.error("\nError on sending tx:", error);
        throw error;
    }
}

async function sendBridgeTransaction(tokenIdentifier: string, amount: string, impersonatedSenderAddress: string, suiRecipient: string) {
    try {
        const impersonatedSender = Address.newFromBech32(impersonatedSenderAddress);
        const impersonatedSenderAccount = await customProxy.getAccount(impersonatedSender);
        const endpoint = Buffer.from("createTransaction").toString("hex");
        const amountHex = decimalToHex(amount);
        const tokenIdentifierHex = Buffer.from(tokenIdentifier).toString("hex");

        let cleanAddress = suiRecipient.startsWith('0x') ? suiRecipient.slice(2) : suiRecipient;
        // const suiRecipientHex = Buffer.from(cleanAddress).toString("hex");

        const dataPayload = `ESDTTransfer@${tokenIdentifierHex}@${amountHex}@${endpoint}@${cleanAddress}`;

        const tx = new Transaction({
            nonce: impersonatedSenderAccount.nonce,
            receiver: bridgeContract,
            sender: impersonatedSender,
            gasLimit: 60000000n,
            chainID: "1",
            version: 1,
            data: Buffer.from(dataPayload, 'utf8'),
        });

        tx.signature = await sender.signTransaction(tx);

        console.log("sending tx...");
        const txHash = await customProxy.sendTransaction(tx);

        await customProxy.awaitTransactionCompleted(txHash);
        console.log("\n✅Tx sent successfuly!");
        console.log("tx hash:", txHash);

        const explorerBaseUrl = "https://testnet-tc-shadowfork-four.internal-explorer.multiversx.com/transactions";
        const explorerUrl = `${explorerBaseUrl}/${txHash}`;
        console.log(`🔗 View on Explorer: ${explorerUrl}\n`);

    } catch (error) {
        console.error("\nError on sending tx:", error);
        throw error;
    }
}

async function sendStakeTransaction(tokenIdentifier: string, amount: string, impersonatedSenderAddress: string) {
    try {
        const impersonatedSender = Address.newFromBech32(impersonatedSenderAddress);
        const impersonatedSenderAccount = await customProxy.getAccount(impersonatedSender);
        const endpoint = Buffer.from("stakeFarm").toString("hex");
        const tokenIdentifierHex = Buffer.from(tokenIdentifier).toString("hex");
        const amountHex = decimalToHex(amount);

        const dataPayload = `ESDTTransfer@${tokenIdentifierHex}@${amountHex}@${endpoint}`;

        const tx = new Transaction({
            nonce: impersonatedSenderAccount.nonce,
            receiver: stakingContract,
            sender: impersonatedSender,
            gasLimit: 60000000n,
            chainID: "1",
            version: 1,
            data: Buffer.from(dataPayload, 'utf8'),
        });

        tx.signature = await sender.signTransaction(tx);

        console.log("sending tx...");
        const txHash = await customProxy.sendTransaction(tx);

        await customProxy.awaitTransactionCompleted(txHash);
        console.log("\n✅Tx sent successfuly!");
        console.log("tx hash:", txHash);

        const explorerBaseUrl = "https://testnet-tc-shadowfork-four.internal-explorer.multiversx.com/transactions";
        const explorerUrl = `${explorerBaseUrl}/${txHash}`;
        console.log(`🔗 View on Explorer: ${explorerUrl}\n`);

    } catch (error) {
        console.error("\nError on sending tx:", error);
        throw error;
    }
}

async function main() {
    const typedData = data as AddressData[];
    const addressesWithUTK = typedData
        .filter(item => BigInt(item.voting_power_breakdown.utk.raw_balance) > 0n)
        .map(item => item.address);

    let index = 0;
    while (index < addressesWithUTK.length) {
        const address = addressesWithUTK[index];
        if(!address) {
            console.log(`No address found at index ${index}, skipping...`);
            index++;
            continue;
        }

        const utkBalance = await getTokenBalanceOfAccount(address, UTKToken);
        if (utkBalance === 0n) {
            console.log(`Address ${address} has 0 UTK balance, skipping...`);
            index++;
            continue;
        }

        const keypair = new Ed25519Keypair();
        const suiRecipient = keypair.getPublicKey().toSuiAddress();

        switch (index % 3) {
            case 0: // 3:1 ratio
                await sendConversionTransaction(XMNToken, utkBalance.toString(), address);
                const xmnBalance = await getTokenBalanceOfAccount(address, XMNToken);
                await sendBridgeTransaction(XMNToken, xmnBalance.toString(), address, suiRecipient);

                saveKeypairToJson(keypair, address, utkBalance/BigInt(10**18), false);
                break;
            case 1: // 1:1 staking on MultiversX
                await sendConversionTransaction(LKXMNToken, utkBalance.toString(), address);
                const lkxmnBalance = await getTokenBalanceOfAccount(address, LKXMNToken);
                await sendStakeTransaction(LKXMNToken, lkxmnBalance.toString(), address);

                // after 3 hours, unstake and bridge to Sui
                break;
            case 2: // 1:1 staking on Sui
                await sendConversionTransaction(XMNToken, utkBalance.toString(), address);
                const xmnBalanceBoosted = await getTokenBalanceOfAccount(address, XMNToken);
                await sendBridgeTransaction(XMNToken, xmnBalanceBoosted.toString(), address, suiRecipient);

                saveKeypairToJson(keypair, address, utkBalance/BigInt(10**18), true);
                // after bridge, stake on Sui
                break;
        }

        console.log(`Waiting 2 seconds before the next transaction... (${index+1}/${addressesWithUTK.length})`);
        await sleep(2000); // 2 seconds
        index++;
    }

}

main()
    .then(() => {
        process.exit(0);
    })
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });