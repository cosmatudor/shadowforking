import { Account, Address, ProxyNetworkProvider, Transaction } from "@multiversx/sdk-core";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function sendTransaction() {
    try {
        const customProxy = new ProxyNetworkProvider("https://proxy-shadowfork-four.elrond.ro");

        const filePath = join(__dirname, "../alice.pem");
        const sender = await Account.newFromPem(filePath);

        const receiver = Address.newFromBech32(
            "erd1zewlg9us79vswjl62mxjc5hahhpwps0sdmes9v5zhp6ravwt38qs96n8rg"
        );

        const impersonatedSender = Address.newFromBech32(
            "erd16xta8867juxzm0sqmfevpa5karkd3l5k9cspns6zj28auv7nugqqpph374"
        );
        const impersonatedSenderAccount = await customProxy.getAccount(impersonatedSender);
        console.log("Impersonated sender balance:", impersonatedSenderAccount.balance.toString());
        console.log("Impersonated sender nonce:", impersonatedSenderAccount.nonce.toString());

        const tx = new Transaction({
            nonce: impersonatedSenderAccount.nonce,
            value: 1000000000000000n,
            receiver: receiver,
            sender: impersonatedSender,
            gasLimit: 5000000n,
            chainID: "1",
            version: 1,
        });

        tx.signature = await sender.signTransaction(tx);

        console.log("sending tx...");
        const txHash = await customProxy.sendTransaction(tx);
        console.log("tx hash:", txHash);

        await customProxy.awaitTransactionCompleted(txHash);
        console.log("✅Tx sent successfuly!");

        const accountOnNetwork = await customProxy.getAccount(receiver);
        console.log("balance", accountOnNetwork.balance.toString());
    } catch (error) {
        console.error("error on sending tx:", error);
        throw error;
    }
}

sendTransaction()
    .then(() => {
        process.exit(0);
    })
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });