
document.addEventListener("DOMContentLoaded", function () {

    const csvPath = "data/Superstore_Cleaning_Working_Copy.csv";

    const status = document.getElementById("dashboardStatus");
    const dashboard = document.getElementById("dashboardContainer");

    status.textContent = "Loading your sales dataset...";

    Papa.parse(csvPath, {
        download: true,
        header: true,
        skipEmptyLines: true,

        complete: function (results) {

            const data = results.data.filter(row =>
                Object.values(row).some(value =>
                    String(value).trim() !== ""
                )
            );

            if (!data.length) {
                status.textContent = "No records found in the CSV file.";
                return;
            }

            window.salesData = data;

            console.log("Dataset loaded:", data.length, "records");

            status.textContent =
                "Dataset successfully loaded — " +
                data.length.toLocaleString() + " records.";

            dashboard.hidden = false;

            createDashboard(data);
        },

        error: function (error) {
            status.textContent =
                "Unable to load dataset: " + error.message;
        }
    });

});


// =====================================
// GLOBAL HELPER FUNCTIONS
// =====================================

function getValue(row, column) {

    const key = Object.keys(row).find(
        item => item.trim().toLowerCase() === column.toLowerCase()
    );

    return key ? row[key] : "";
}


function number(value) {

    const cleaned = String(value ?? "")
        .replace(/[$,₹\s]/g, "");

    const result = Number(cleaned);

    return Number.isFinite(result) ? result : 0;
}


function parseDate(value) {

    const date = String(value || "").trim();

    if (!date) return null;

    let match = date.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);

    if (match) {
        return new Date(
            Number(match[1]),
            Number(match[2]) - 1,
            Number(match[3])
        );
    }

    match = date.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);

    if (match) {
        return new Date(
            Number(match[3]),
            Number(match[2]) - 1,
            Number(match[1])
        );
    }

    const parsed = new Date(date);

    return Number.isNaN(parsed.getTime()) ? null : parsed;
}


function getYear(value) {

    const date = String(value || "").trim();

    if (!date) return null;

    let match = date.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);

    if (match) return match[1];

    match = date.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);

    if (match) return match[3];

    const parsed = new Date(date);

    if (!Number.isNaN(parsed.getTime())) {
        return String(parsed.getFullYear());
    }

    return null;
}


function formatCurrency(value) {

    const abs = Math.abs(value);

    if (abs >= 1000000) {
        return "₹" + (value / 1000000).toFixed(2) + "M";
    }

    if (abs >= 1000) {
        return "₹" + (value / 1000).toFixed(2) + "K";
    }

    return "₹" + Number(value).toFixed(2);
}


function formatShort(value) {

    if (Math.abs(value) >= 1000000) {
        return (value / 1000000).toFixed(1) + "M";
    }

    if (Math.abs(value) >= 1000) {
        return (value / 1000).toFixed(0) + "K";
    }

    return value;
}


// =====================================
// INTERACTIVE DASHBOARD FILTERS
// =====================================

function createDashboard(originalData) {

    const startInput = document.getElementById("startDate");
    const endInput = document.getElementById("endDate");
    const regionInput = document.getElementById("regionFilter");
    const resetButton = document.getElementById("resetFilters");

    if (!startInput || !endInput || !regionInput || !resetButton) {
        console.error("Dashboard filter elements are missing.");
        renderDashboard(originalData);
        return;
    }

    const dates = originalData
        .map(row => parseDate(getValue(row, "Order Date")))
        .filter(Boolean)
        .sort((a, b) => a - b);

    if (!dates.length) {
        console.error("No valid Order Dates found.");
        renderDashboard(originalData);
        return;
    }

    const minDate = dates[0];
    const maxDate = dates[dates.length - 1];

    function toInputDate(date) {

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    startInput.min = toInputDate(minDate);
    startInput.max = toInputDate(maxDate);

    endInput.min = toInputDate(minDate);
    endInput.max = toInputDate(maxDate);

    startInput.value = toInputDate(minDate);
    endInput.value = toInputDate(maxDate);
    regionInput.value = "All";

    function applyFilters() {

        const startDate = startInput.value
            ? new Date(startInput.value + "T00:00:00")
            : null;

        const endDate = endInput.value
            ? new Date(endInput.value + "T23:59:59")
            : null;

        const selectedRegion = regionInput.value;

        if (startDate && endDate && startDate > endDate) {
            console.warn("Start date cannot be after end date.");
            return;
        }

        const filteredData = originalData.filter(row => {

            const orderDate = parseDate(getValue(row, "Order Date"));

            const dateMatches =
                orderDate &&
                (!startDate || orderDate >= startDate) &&
                (!endDate || orderDate <= endDate);

            const regionMatches =
                selectedRegion === "All" ||
                String(getValue(row, "Region")).trim() === selectedRegion;

            return dateMatches && regionMatches;
        });

        console.log("Filtered records:", filteredData.length);

        renderDashboard(filteredData);
    }

    startInput.addEventListener("change", applyFilters);
    endInput.addEventListener("change", applyFilters);
    regionInput.addEventListener("change", applyFilters);

    resetButton.addEventListener("click", function () {

        startInput.value = toInputDate(minDate);
        endInput.value = toInputDate(maxDate);
        regionInput.value = "All";

        applyFilters();
    });

    applyFilters();
}


// =====================================
// DASHBOARD CALCULATIONS AND CHARTS
// =====================================

function renderDashboard(data) {

    // KPI calculations

    const totalSales = data.reduce(
        (sum, row) => sum + number(getValue(row, "Sales")), 0
    );

    const totalProfit = data.reduce(
        (sum, row) => sum + number(getValue(row, "Profit")), 0
    );

    const totalOrders = new Set(
        data.map(row => String(getValue(row, "Order ID")).trim())
            .filter(Boolean)
    ).size;

    const profitMargin = totalSales
        ? (totalProfit / totalSales) * 100
        : 0;


    // KPI cards

    const cards = [
        {
            label: "Total Sales",
            value: formatCurrency(totalSales)
        },
        {
            label: "Total Profit",
            value: formatCurrency(totalProfit)
        },
        {
            label: "Total Orders",
            value: (totalOrders / 1000).toFixed(2) + "K"
        },
        {
            label: "Profit Margin",
            value: profitMargin.toFixed(2) + "%"
        }
    ];

    document.getElementById("dashboardCards").innerHTML =
        cards.map(card => `
            <div class="dashboard-card">
                <p>${card.label}</p>
                <h2>${card.value}</h2>
            </div>
        `).join("");


    // Data aggregation

    function aggregate(column, metric) {

        const totals = {};

        data.forEach(row => {

            const label = String(getValue(row, column)).trim();

            if (!label) return;

            totals[label] = (totals[label] || 0) +
                number(getValue(row, metric));

        });

        return totals;
    }


    // Sales by year

    const salesByYear = {};

    data.forEach(row => {

        const year = getYear(getValue(row, "Order Date"));

        if (!year) return;

        salesByYear[year] = (salesByYear[year] || 0) +
            number(getValue(row, "Sales"));

    });


    // Chart colors

    const chartColors = [
        "#299DFF",
        "#536DFF",
        "#00C6FF",
        "#697BFF",
        "#2E5BFF",
        "#00A6CA"
    ];


    // Common chart function

    function drawChart(id, values, type, label, extraOptions = {}) {

        const canvas = document.getElementById(id);

        if (!canvas) {
            console.warn("Chart canvas not found:", id);
            return;
        }

        const existingChart = Chart.getChart(canvas);

        if (existingChart) {
            existingChart.destroy();
        }

        const labels = Object.keys(values);
        const chartValues = Object.values(values);

        const isDoughnut = type === "doughnut";
        const isHorizontal = extraOptions.indexAxis === "y";

        new Chart(canvas, {

            type: type,

            data: {
                labels: labels,

                datasets: [{
                    label: label,
                    data: chartValues,

                    backgroundColor: isDoughnut
                        ? chartColors
                        : "#299DFF",

                    borderColor: isDoughnut
                        ? "#070B14"
                        : "#00C6FF",

                    borderWidth: isDoughnut ? 2 : 1,
                    borderRadius: isDoughnut ? 0 : 6,
                    tension: 0.4,
                    fill: false
                }]
            },

            options: {

                responsive: true,
                maintainAspectRatio: false,

                indexAxis: extraOptions.indexAxis || "x",

                plugins: {

                    legend: {
                        display: isDoughnut,
                        position: "bottom",

                        labels: {
                            color: "#AAB6C8",
                            padding: 15
                        }
                    },

                    tooltip: {
                        callbacks: {
                            label: function (context) {

                                const value =
                                    context.parsed.y ??
                                    context.parsed.x ??
                                    context.parsed;

                                return label + ": " + formatCurrency(value);
                            }
                        }
                    }
                },

                scales: isDoughnut ? {} : {

                    x: {
                        ticks: {
                            color: "#AAB6C8",
                            callback: function (value) {
                                return isHorizontal
                                    ? formatShort(value)
                                    : value;
                            }
                        },

                        grid: {
                            color: "rgba(170,182,200,0.08)"
                        }
                    },

                    y: {
                        ticks: {
                            color: "#AAB6C8",
                            callback: function (value) {
                                return isHorizontal
                                    ? value
                                    : formatShort(value);
                            }
                        },

                        grid: {
                            color: "rgba(170,182,200,0.08)"
                        }
                    }
                },

                ...extraOptions
            }

        });
    }


    // =====================================
    // ALL 9 DASHBOARD CHARTS
    // =====================================

    // 1. Sales by Category

    drawChart(
        "categoryChart",
        aggregate("Category", "Sales"),
        "bar",
        "Sales"
    );


    // 2. Sales by Region

    drawChart(
        "regionChart",
        aggregate("Region", "Sales"),
        "bar",
        "Sales"
    );


    // 3. Sales by Year

    drawChart(
        "yearChart",
        salesByYear,
        "line",
        "Sales"
    );


    // 4. Profit by Sub-Category

    drawChart(
        "profitChart",
        aggregate("Sub-Category", "Profit"),
        "bar",
        "Profit"
    );


    // 5. Sales by Segment

    drawChart(
        "segmentChart",
        aggregate("Segment", "Sales"),
        "doughnut",
        "Sales"
    );


    // 6. Top 10 Products by Sales

    const salesByProduct = aggregate("Product Name", "Sales");

    const topProducts = Object.fromEntries(
        Object.entries(salesByProduct)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
    );

    drawChart(
        "productChart",
        topProducts,
        "bar",
        "Sales",
        { indexAxis: "y" }
    );


    // 7. Profit by Category

    drawChart(
        "profitCategoryChart",
        aggregate("Category", "Profit"),
        "bar",
        "Profit"
    );


    // 8. Profit by Region

    drawChart(
        "profitRegionChart",
        aggregate("Region", "Profit"),
        "bar",
        "Profit"
    );


    // 9. Top 10 Customers by Sales

    const salesByCustomer = aggregate("Customer Name", "Sales");

    const topCustomers = Object.fromEntries(
        Object.entries(salesByCustomer)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
    );

    drawChart(
        "customerChart",
        topCustomers,
        "bar",
        "Sales",
        { indexAxis: "y" }
    );


    console.log("All 9 dashboard charts created successfully.");
}
