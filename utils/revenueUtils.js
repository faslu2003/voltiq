export const fillMissingIntervals = (revenueTrends, startDate, endDate, groupingUnit) => {
    if (!["hour", "day", "month"].includes(groupingUnit)) {
        throw new Error("Invalid grouping unit.");
    }

    const salesMap = new Map();

    for (const entry of revenueTrends) {
        salesMap.set(entry.date.getTime(), entry.netSales);
    }

    const completeTrends = [];
    const currentDate = new Date(startDate);

    while (currentDate < endDate) {
        const netSales = salesMap.get(currentDate.getTime());

        completeTrends.push({
            date: new Date(currentDate),
            netSales: netSales ?? 0
        });

        if (groupingUnit === "day") currentDate.setDate(currentDate.getDate() + 1);
        if (groupingUnit === "hour") currentDate.setHours(currentDate.getHours() + 1);
        if (groupingUnit === "month") currentDate.setMonth(currentDate.getMonth() + 1);
    }

    return completeTrends;
};
