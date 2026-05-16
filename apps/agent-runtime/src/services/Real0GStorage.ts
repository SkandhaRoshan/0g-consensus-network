import { ZgFile, Indexer } from '@0gfoundation/0g-storage-ts-sdk';
import { ethers } from 'ethers';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { logger } from '../utils/logger';

export class Real0GStorage {
    private indexer: Indexer;
    private signer: ethers.Wallet;
    private tempDir: string;

    constructor() {
        const rpcUrl = process.env.ZEROG_RPC_URL!;
        const indexerUrl = process.env.ZEROG_STORAGE_INDEXER!;
        const privateKey = process.env.PRIVATE_KEY!;
        const provider = new ethers.JsonRpcProvider(rpcUrl);
        this.signer = new ethers.Wallet(privateKey, provider);
        this.indexer = new Indexer(indexerUrl);
        this.tempDir = path.join(process.cwd(), 'temp');
        if (!fs.existsSync(this.tempDir)) fs.mkdirSync(this.tempDir, { recursive: true });
        logger.info('Real0GStorage initialized with official 0G TypeScript SDK');
    }

    async uploadJSON(data: any, type: string): Promise<string> {
        const tempFile = path.join(this.tempDir, `${type}_${crypto.randomUUID()}.json`);
        try {
            fs.writeFileSync(tempFile, JSON.stringify(data, null, 2));
            const file = await ZgFile.fromFilePath(tempFile);
            const [tree, treeErr] = await file.merkleTree();
            if (treeErr) throw new Error(`Merkle tree error: ${treeErr}`);
            const rootHash = tree?.rootHash() || '';
            const [tx, uploadErr] = await this.indexer.upload(file, process.env.ZEROG_RPC_URL!, this.signer);
            if (uploadErr) throw new Error(`Upload error: ${uploadErr}`);
            // Handle both single and fragmented responses
            const txHash = 'txHash' in tx ? tx.txHash : tx.txHashes?.[0];
            logger.info(`Uploaded ${type} to 0G Storage`, { rootHash, txHash });
            await file.close();
            return rootHash;
        } finally {
            if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
        }
    }

    async downloadJSON(rootHash: string): Promise<any> {
        const tempFile = path.join(this.tempDir, `download_${crypto.randomUUID()}.json`);
        try {
            const err = await this.indexer.download(rootHash, tempFile, true);
            if (err) throw new Error(`Download error: ${err}`);
            return JSON.parse(fs.readFileSync(tempFile, 'utf-8'));
        } finally {
            if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
        }
    }

    async verifyStorage(rootHash: string): Promise<boolean> {
        try {
            const tempFile = path.join(this.tempDir, `verify_${crypto.randomUUID()}.json`);
            const err = await this.indexer.download(rootHash, tempFile, true);
            fs.unlinkSync(tempFile);
            return err === null;
        } catch {
            return false;
        }
    }
}
