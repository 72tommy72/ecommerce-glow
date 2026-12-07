/** Packages that do not ship their own type definitions. */

declare module "voucher-code-generator" {
    interface GenerateOptions {
        length?: number;
        count?: number;
        charset?: string;
        prefix?: string;
        postfix?: string;
        pattern?: string;
    }

    const voucherCodes: {
        generate(options?: GenerateOptions): string[];
        charset(name: string): string;
    };

    export default voucherCodes;
}
