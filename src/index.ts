import { Account, Address, ProxyNetworkProvider, Transaction } from "@multiversx/sdk-core";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const customProxy = new ProxyNetworkProvider("https://proxy-shadowfork-four.elrond.ro");

const filePath = join(__dirname, "../alice.pem");
const sender = await Account.newFromPem(filePath);

const conversionContract = Address.newFromBech32("")

const impersonatedSender = Address.newFromBech32("erd1hev9k6ec8xg9dc2s3jt2fhrme6vhqmwsraxdrv5hn9qg3mnfk6us6nje6r");
const impersonatedSenderAccount = await customProxy.getAccount(impersonatedSender);

async function sendConversionTransaction() {
    try {
        const inputToken = "UTK-2f80e9";
        const outputToken = "XMN-ebb497";
        const amount = 10_000n;

        const inputTokenHex = Buffer.from(inputToken).toString("hex");
        const outputTokenHex = Buffer.from(outputToken).toString("hex");
        const amountHex = amount.toString(16);

        const dataPayload = `ESDTTransfer@${inputTokenHex}@${amountHex}@convert@${outputTokenHex}`;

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
        console.log("✅Tx sent successfuly!");
        console.log("\ntx hash:", txHash);

    } catch (error) {
        console.error("\nError on sending tx:", error);
        throw error;
    }
}

async function sendBridgeTransaction() {
    try {
        const tokenIdentifier = "XMN-ebb497";
        const tokenIdentifierHex = Buffer.from(tokenIdentifier).toString("hex");

        const tokenAmount = 3000n;
        const tokenAmountHex = tokenAmount.toString(16);

        const suiRecipient = "0xde91225b70964422bbaea44f2b77bf76e962eb7b1607039783bd2af31e96ce74";

        const dataPayload = `ESDTTransfer@${tokenIdentifierHex}@${tokenAmountHex}@createTransaction@${suiRecipient}`;

        const tx = new Transaction({
            nonce: impersonatedSenderAccount.nonce,
            receiver: conversionContract,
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


async function main() {
    await sendConversionTransaction();
}

main()
    .then(() => {
        process.exit(0);
    })
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });