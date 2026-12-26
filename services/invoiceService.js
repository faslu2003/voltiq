import Order from '../src/models/Order.js';

import ejs from 'ejs';
import path from 'node:path';

import * as pdfGenerator from '../utils/pdfGenerator.js';


export const getInvoice = async (orderId, userId) => {

    const filter = { orderId };

    if (userId) filter.userId = userId;

    const order = await Order.findOne(filter);

    if (!order) {
        return {
            success: false,
            message: "Order not found."
        };
    }

    if (!order.invoice) {
        return {
            success: false,
            message: "No invoice has been issued for this order."
        };
    }

    const includedItemIds = order.invoice.includedItemIds;

    const invoiceItems = [];

    for (const id of includedItemIds) {
        for (const item of order.orderItems) {
            if (id.equals(item._id)) {
                invoiceItems.push(item);
                break;
            }
        }
    }

    if (invoiceItems.length === 0 ||
        invoiceItems.length !== includedItemIds.length
    ) {
        return {
            success: false,
            message: "Invoice data is incomplete."
        };
    }

    let originalSubtotal = 0;
    let offerSavings = 0;
    let discountedSubtotal = 0;
    let couponDiscount = 0;

    for (const item of invoiceItems) {
        originalSubtotal += (item.originalPrice ?? item.orderedPrice) * item.quantity;
        offerSavings += (item.offerDiscount ?? 0) * item.quantity;
        discountedSubtotal += item.orderedPrice * item.quantity;
        couponDiscount += item.discountAllocated ?? 0;
    }

    const shippingCharge = order.shippingCharge ?? 0;
    const codCharge = order.codCharge ?? 0;

    const grandTotal = Number(
        (discountedSubtotal - couponDiscount + shippingCharge + codCharge).toFixed(2)
    );

    const { invoiceNumber, issuedAt } = order.invoice;
    const { shippingAddress, payment } = order;


    return {
        success: true,
        invoice: {
            invoiceNumber,
            issuedDate: issuedAt,
            orderId,
            shippingAddress,
            paymentMethod: payment.paymentMethod,
            purchasedItems: invoiceItems,
            originalSubtotal,
            offerSavings,
            discountedSubtotal,
            couponDiscount,
            shippingCharge,
            codCharge,
            grandTotal
        }
    };
}


export const generateInvoicePdf = async (orderId, userId) => {

    const result = await getInvoice(orderId, userId);

    if (!result.success) {
        return result;
    }

    const templatePath = path.join(import.meta.dirname, '../views/shared/invoice.ejs');

    const html = await ejs.renderFile(templatePath, {
        invoice: result.invoice
    });

    const pdf = await pdfGenerator.generatePDF(html);

    return {
        success: true,
        pdf,
        invoiceNumber: result.invoice.invoiceNumber
    };
}