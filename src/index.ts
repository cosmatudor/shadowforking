import { Account, Address, ProxyNetworkProvider, Transaction, SmartContractQuery, StringValue } from "@multiversx/sdk-core";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const customProxy = new ProxyNetworkProvider("https://proxy-shadowfork-four.elrond.ro");

const filePath = join(__dirname, "../alice.pem");
const sender = await Account.newFromPem(filePath);

const conversionContract = Address.newFromBech32("erd1qqqqqqqqqqqqqpgqdc60rgndh94tw38xknd9gp5epkv8c2c78uqqvfhfzd");
const stakingContract = Address.newFromBech32("erd1qqqqqqqqqqqqqpgqn48xakh0pzruq58pl47xdfmc9tz7wsht8uqq45k42e");
const bridgeContract = Address.newFromBech32("erd1qqqqqqqqqqqqqpgqn48xakh0pzruq58pl47xdfmc9tz7wsht8uqq45k42e");

const impersonatedSender = Address.newFromBech32("erd18wdq89mrhfg0keu49kk5umnlrls06dldvuecmg7gur620zad00hs5dxta3");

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

async function sendConversionTransaction(tokenIdentifier: string, amount: string) {
    try {
        const impersonatedSenderAccount = await customProxy.getAccount(impersonatedSender);
        const endpoint = Buffer.from("convert").toString("hex");
        const inputTokenHex = Buffer.from("UTK-2f80e9").toString("hex");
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

async function sendBridgeTransaction(tokenIdentifier: string, amount: string) {
    try {
        const impersonatedSenderAccount = await customProxy.getAccount(impersonatedSender);
        const endpoint = Buffer.from("createTransaction").toString("hex");
        const amountHex = decimalToHex(amount);
        const tokenIdentifierHex = Buffer.from(tokenIdentifier).toString("hex");

        const suiRecipient = "0xde91225b70964422bbaea44f2b77bf76e962eb7b1607039783bd2af31e96ce74";

        const dataPayload = `ESDTTransfer@${tokenIdentifierHex}@${amountHex}@${endpoint}@${suiRecipient}`;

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
        console.log("✅Tx sent successfuly!");
        console.log("\ntx hash:", txHash);

    } catch (error) {
        console.error("\nError on sending tx:", error);
        throw error;
    }
}

async function sendStakeTransaction(tokenIdentifier: string, amount: string) {
    try {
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
    // await sendConversionTransaction("XMN-ebb497", "27000000000000000000000");
    // await sendConversionTransaction("LKXMN-ebb497", "3400000000000000000000");
    await sendStakeTransaction("LKXMN-ebb497", "3400000000");
}

main()
    .then(() => {
        process.exit(0);
    })
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });