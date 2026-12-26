export const getDateRange = (period, fromDate, toDate) => {

    const validPeriods = ["daily", "weekly", "monthly", "yearly", "custom"];

    if (!validPeriods.includes(period)) {
        return {
            success: false,
            message: "Invalid period."
        };
    }

    const now = new Date();

    let startDate;
    let endDate;

    if (period === "daily") {
        const today = new Date(now);
        today.setHours(0, 0, 0, 0);

        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(0, 0, 0, 0);

        startDate = today;
        endDate = tomorrow;
    }

    if (period === "weekly") {
        const day = now.getDay();
        const daysSinceMonday = day === 0 ? 6 : day - 1;

        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - daysSinceMonday);
        startOfWeek.setHours(0, 0, 0, 0);

        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(endOfWeek.getDate() + 7);

        startDate = startOfWeek;
        endDate = endOfWeek;
    }

    if (period === "monthly") {
        const startOfMonth = new Date(now);
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);

        const endOfMonth = new Date(startOfMonth);
        endOfMonth.setMonth(endOfMonth.getMonth() + 1);

        startDate = startOfMonth;
        endDate = endOfMonth;
    }

    if (period === "yearly") {
        const startOfYear = new Date(now);
        startOfYear.setMonth(0);
        startOfYear.setDate(1);
        startOfYear.setHours(0, 0, 0, 0);

        const endOfYear = new Date(startOfYear);
        endOfYear.setFullYear(endOfYear.getFullYear() + 1);

        startDate = startOfYear;
        endDate = endOfYear;
    }

    if (period === "custom") {
        if (!fromDate || !toDate) {
            return {
                success: false,
                message: "Please select both start and end dates."
            };
        }

        if (!isValidDate(fromDate) || !isValidDate(toDate)) {
            return {
                success: false,
                message: "Invalid date."
            };
        }

        startDate = new Date(`${fromDate}T00:00:00+05:30`);
        endDate = new Date(`${toDate}T00:00:00+05:30`);

        if (startDate > endDate) {
            return {
                success: false,
                message: "Start date cannot be after end date."
            };
        }

        endDate.setUTCDate(endDate.getUTCDate() + 1);
    }

    return {
        success: true,
        startDate,
        endDate
    };
}


const isValidDate = (value) => {

    if (typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00Z`);

    if (Number.isNaN(date.getTime())) {
        return false;
    }

    return date.toISOString().slice(0, 10) === value;
};