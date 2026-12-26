export const calculateOrderSummary = (order) => {
    const cancelledItems = order.orderItems.filter((item) => {
        return item.cancellationDetails?.cancelStatus === "Cancelled";
    });

    const nonCancelledItems = order.orderItems.filter((item) => {
        return item.cancellationDetails?.cancelStatus !== "Cancelled";
    });

    let cancelledAmount = 0;
    let cancellationRefundAmount = 0;
    let returnRefundAmount = 0;

    cancelledItems.forEach((item) => {
        cancelledAmount += item.orderedPrice * item.quantity - (item.discountAllocated ?? 0);
        if (item.cancellationDetails.refundStatus === "Completed") {
            cancellationRefundAmount += item.cancellationDetails.refundAmount ?? 0;
        }
    });

    nonCancelledItems.forEach((item) => {
        if (
            item.returnDetails?.returnStatus === "Completed" &&
            item.returnDetails?.refundStatus === "Completed"
        ) {
            returnRefundAmount += item.returnDetails.refundAmount ?? 0;
        }
    });

    const allItemsCancelled = nonCancelledItems.length === 0;

    const cancelledShippingCharge = allItemsCancelled ? (order.shippingCharge ?? 0) : 0;

    const cancelledCodCharge =
        allItemsCancelled && order.payment.paymentMethod === "COD" ? (order.codCharge ?? 0) : 0;

    const totalRefundAmount = cancellationRefundAmount + returnRefundAmount;

    const adjustedOrderTotal =
        order.totalPrice - cancelledAmount - cancelledShippingCharge - cancelledCodCharge;

    const netOrderAmount = adjustedOrderTotal - returnRefundAmount;

    return {
        cancelledAmount: Number(cancelledAmount.toFixed(2)),
        cancellationRefundAmount: Number(cancellationRefundAmount.toFixed(2)),
        returnRefundAmount: Number(returnRefundAmount.toFixed(2)),
        totalRefundAmount: Number(totalRefundAmount.toFixed(2)),
        adjustedOrderTotal: Number(adjustedOrderTotal.toFixed(2)),
        netOrderAmount: Number(netOrderAmount.toFixed(2)),
        allItemsCancelled,
        cancelledShippingCharge,
        cancelledCodCharge
    };
};
