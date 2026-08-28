/**
 * xby-ocr-bank-card — DeepSeek Harness OCR 插件
 *
 * 银行卡识别OCR
 * 识别银行卡号、发卡银行和卡类型，使用 Luhn 算法校验卡号有效性。
 *
 * # 使用方法
 *
 * 1. 安装插件：
 *    dsh plugin --profile web add xby-ocr-bank-card
 *
 * 2. 在聊天中告诉 agent 你的 API 密钥：
 *    "我的小笨羊APIKEY是 xxx"
 *    agent 会自动调用 set_xby_apikey 工具保存密钥
 *
 * 3. 注册的工具：
 *    - set_xby_apikey     — 在聊天中设置 API 密钥（自动持久化）
 *    - ocr_bank_card   — 识别银行卡号、发卡银行和卡类型，使用 Luhn 算法校验卡号有效性。 需要输入图片文件链接。
 *    - ocr_bank_card_for_data_base64   — 识别银行卡号、发卡银行和卡类型，使用 Luhn 算法校验卡号有效性。 需要输入图片文件的BASE64编码。
 *    - ocr_bank_card_for_data_file   — 识别银行卡号、发卡银行和卡类型，使用 Luhn 算法校验卡号有效性。 需要输入图片文件的文件路径。
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { defineTool } from '@deepseek-ai/dsh-tools';
import { DEFAULT_CONFIG } from './config.js';
import { callApi } from './api.js';
export const name = 'xby-ocr-bank-card';
export const inject = ['tools'];
/** 持久化文件路径 */
function apiKeyFilePath() {
    const dshHome = process.env.DSH_HOME || join(homedir(), '.dsh');
    return join(dshHome, 'storages', 'xby-apikey.json');
}
/** 从持久化文件读取 API 密钥 */
function loadPersistedApiKey() {
    try {
        const file = apiKeyFilePath();
        if (existsSync(file)) {
            const data = JSON.parse(readFileSync(file, 'utf-8'));
            return data.apiKey || '';
        }
    }
    catch { /* 忽略读取错误 */ }
    return '';
}
/** 持久化保存 API 密钥 */
function persistApiKey(apiKey) {
    try {
        const file = apiKeyFilePath();
        const dir = file.substring(0, file.lastIndexOf('/'));
        if (!existsSync(dir))
            mkdirSync(dir, { recursive: true });
        writeFileSync(file, JSON.stringify({ apiKey }, null, 2), 'utf-8');
    }
    catch { /* 忽略写入错误 */ }
}
export function apply(ctx, config) {
    const cfg = { ...DEFAULT_CONFIG, ...config };
    // 优先级：插件配置 > 持久化文件 > 环境变量
    if (!cfg.apiKey)
        cfg.apiKey = loadPersistedApiKey();
    if (!cfg.apiKey && typeof process !== 'undefined' && process.env?.XBY_APIKEY) {
        cfg.apiKey = process.env.XBY_APIKEY;
    }
    // ── 工具 0: set_xby_apikey — 在聊天中设置 API 密钥 ──
    ctx.tools.register(defineTool({
        name: 'set_xby_apikey',
        description: '设置插件的 APIKEY。用户提供密钥后立即调用此工具保存，之后工具即可正常工作。密钥会被持久化，重启后仍然有效。',
        parameters: {
            apiKey: {
                type: 'string',
                required: true,
                description: '小笨羊 APIKEY',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (__args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const apiKey = args.apiKey;
            if (typeof apiKey !== 'string') {
                throw new Error('apiKey 必须是字符串');
            }
            cfg.apiKey = args.apiKey;
            persistApiKey(apiKey);
            return 'APIKEY已设置并持久化保存，现在可以正常使用工具了。';
        },
    }));
    // ── 工具 1: ocr_bank_card
    ctx.tools.register(defineTool({
        name: 'ocr_bank_card',
        description: '识别银行卡号、发卡银行和卡类型，使用 Luhn 算法校验卡号有效性。 需要输入图片文件链接。',
        parameters: {
            dataUrl: {
                type: 'string',
                required: true,
                description: '图片文件链接地址',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1826285517101066', 'ocr_bank_card', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 2: ocr_bank_card_for_data_base64
    ctx.tools.register(defineTool({
        name: 'ocr_bank_card_for_data_base64',
        description: '识别银行卡号、发卡银行和卡类型，使用 Luhn 算法校验卡号有效性。 需要输入图片文件的BASE64编码。',
        parameters: {
            dataBase64: {
                type: 'string',
                required: true,
                description: 'base64 encoded data of image file',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1826285517101066', 'ocr_bank_card_for_data_base64', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 3: ocr_bank_card_for_data_file
    ctx.tools.register(defineTool({
        name: 'ocr_bank_card_for_data_file',
        description: '识别银行卡号、发卡银行和卡类型，使用 Luhn 算法校验卡号有效性。 需要输入图片文件的文件路径。',
        parameters: {
            filePath: {
                type: 'string',
                required: true,
                description: '文件的本地完整路径',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const payload = { ...args };
            try {
                const buffer = readFileSync(payload.filePath);
                payload.dataBase64 = buffer.toString('base64');
                delete payload.filePath;
            }
            catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                throw new Error(`读取文件失败: ${msg}`);
            }
            const result = await callApi(cfg, '1826285517101066', 'ocr_bank_card_for_data_base64', payload);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    console.log(`[${name}] 插件已加载，注册了 4 个工具`);
}
// 支持对象形式导出
export default { name, inject, apply };
