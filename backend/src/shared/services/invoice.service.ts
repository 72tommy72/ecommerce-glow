import fs from "fs";
import path from "path";
import PDFDocument from "pdfkit";

const PAGE_MARGIN = 50;
const TABLE_TOP = 330;
const ROW_HEIGHT = 30;

export interface InvoiceItem {
    name?: string;
    quantity?: number;
    itemPrice?: number;
    totalPrice?: number;
}

export interface InvoiceInput {
    shipping: { name?: string; address?: string; country?: string };
    items: InvoiceItem[];
    subTotal: number;
    paid: number;
    invoiceNumber: string;
}

type Doc = PDFKit.PDFDocument;

const formatCurrency = (value?: number): string => `EGP ${Number(value ?? 0).toFixed(2)}`;

const formatDate = (date: Date): string =>
    `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`;

const drawHorizontalRule = (doc: Doc, y: number): void => {
    doc.strokeColor("#aaaaaa").lineWidth(1).moveTo(50, y).lineTo(550, y).stroke();
};

const drawTableRow = (
    doc: Doc,
    y: number,
    item: string,
    unitCost: string,
    quantity: string,
    lineTotal: string
): void => {
    doc.fontSize(10)
        .text(item, 50, y)
        .text(unitCost, 280, y, { width: 90, align: "right" })
        .text(quantity, 370, y, { width: 90, align: "right" })
        .text(lineTotal, 0, y, { align: "right" });
};

const drawHeader = (doc: Doc): void => {
    doc.fillColor("#444444")
        .fontSize(20)
        .text("STUDIO", 110, 57)
        .fontSize(10)
        .text("STUDIO", 200, 50, { align: "right" })
        .text("123 Main Street", 200, 65, { align: "right" })
        .text("Cairo, Egypt", 200, 80, { align: "right" })
        .moveDown();
};

const drawCustomerInformation = (doc: Doc, invoice: InvoiceInput): void => {
    doc.fillColor("#444444").fontSize(20).text("Invoice", 50, 160);
    drawHorizontalRule(doc, 185);

    const top = 200;

    doc.fontSize(10)
        .text("Invoice Number:", 50, top)
        .font("Helvetica-Bold")
        .text(String(invoice.invoiceNumber), 150, top)
        .font("Helvetica")
        .text("Invoice Date:", 50, top + 15)
        .text(formatDate(new Date()), 150, top + 15)
        .text("Order Price:", 50, top + 30)
        .text(formatCurrency(invoice.paid), 150, top + 30)
        .font("Helvetica-Bold")
        .text(invoice.shipping.name ?? "", 300, top)
        .font("Helvetica")
        .text(invoice.shipping.address ?? "", 300, top + 15)
        .text(invoice.shipping.country ?? "", 300, top + 30)
        .moveDown();

    drawHorizontalRule(doc, 252);
};

const drawItemsTable = (doc: Doc, invoice: InvoiceInput): void => {
    doc.font("Helvetica-Bold");
    drawTableRow(doc, TABLE_TOP, "Item", "Item Price", "Quantity", "Item Total Price");
    drawHorizontalRule(doc, TABLE_TOP + 20);
    doc.font("Helvetica");

    const items = invoice.items ?? [];

    items.forEach((item, index) => {
        const position = TABLE_TOP + (index + 1) * ROW_HEIGHT;
        drawTableRow(
            doc,
            position,
            item.name ?? "",
            formatCurrency(item.itemPrice),
            String(item.quantity ?? 0),
            formatCurrency(item.totalPrice)
        );
        drawHorizontalRule(doc, position + 20);
    });

    const subTotalPosition = TABLE_TOP + (items.length + 1) * ROW_HEIGHT;
    drawTableRow(doc, subTotalPosition, "", "Subtotal", "", formatCurrency(invoice.subTotal));

    const discountPosition = subTotalPosition + 20;
    drawTableRow(
        doc,
        discountPosition,
        "",
        "Discount",
        "",
        formatCurrency(invoice.subTotal - invoice.paid)
    );

    const totalPosition = discountPosition + 25;
    doc.font("Helvetica-Bold");
    drawTableRow(doc, totalPosition, "", "Order final price", "", formatCurrency(invoice.paid));
    doc.font("Helvetica");
};

const drawFooter = (doc: Doc): void => {
    doc.fontSize(10).text(
        "Payment is due within 15 days. Thank you for your business.",
        50,
        780,
        { align: "center", width: 500 }
    );
};

/**
 * Renders the invoice PDF and resolves once the file is fully written.
 * (The original implementation called `doc.end()` before piping the stream,
 * so the uploaded file could still be empty.)
 */
export const createInvoice = (invoice: InvoiceInput, filePath: string): Promise<string> =>
    new Promise((resolve, reject) => {
        try {
            fs.mkdirSync(path.dirname(filePath), { recursive: true });

            const doc = new PDFDocument({ size: "A4", margin: PAGE_MARGIN });
            const stream = fs.createWriteStream(filePath);

            doc.pipe(stream);
            drawHeader(doc);
            drawCustomerInformation(doc, invoice);
            drawItemsTable(doc, invoice);
            drawFooter(doc);
            doc.end();

            stream.on("finish", () => resolve(filePath));
            stream.on("error", reject);
        } catch (error) {
            reject(error);
        }
    });

export const removeInvoiceFile = (filePath: string): void => {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
};
