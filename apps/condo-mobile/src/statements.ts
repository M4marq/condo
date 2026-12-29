export type StatementLineItem = {
    label: string
    amount: number
}

export type ResidentStatement = {
    id: string
    name: string
    unit: string
    email: string
    lineItems: StatementLineItem[]
}

export const DEMO_STATEMENTS: ResidentStatement[] = [
    {
        id: 'resident-1',
        name: 'Amira Chen',
        unit: '4B',
        email: 'amira.chen@example.com',
        lineItems: [
            { label: 'Building maintenance', amount: 124 },
            { label: 'Water and sewer', amount: 38.4 },
            { label: 'Waste services', amount: 22 },
            { label: 'Reserve fund contribution', amount: 45 },
        ],
    },
    {
        id: 'resident-2',
        name: 'Jonas Lee',
        unit: '7A',
        email: 'jonas.lee@example.com',
        lineItems: [
            { label: 'Building maintenance', amount: 124 },
            { label: 'Water and sewer', amount: 30 },
            { label: 'Waste services', amount: 22 },
            { label: 'Reserve fund contribution', amount: 45 },
        ],
    },
    {
        id: 'resident-3',
        name: 'Priya Nair',
        unit: '2C',
        email: 'priya.nair@example.com',
        lineItems: [
            { label: 'Building maintenance', amount: 124 },
            { label: 'Water and sewer', amount: 52.5 },
            { label: 'Waste services', amount: 22 },
            { label: 'Reserve fund contribution', amount: 45 },
        ],
    },
    {
        id: 'resident-4',
        name: 'Elena Torres',
        unit: '5D',
        email: 'elena.torres@example.com',
        lineItems: [
            { label: 'Building maintenance', amount: 124 },
            { label: 'Water and sewer', amount: 17.75 },
            { label: 'Waste services', amount: 22 },
            { label: 'Reserve fund contribution', amount: 45 },
        ],
    },
]

export function calculateTotal (statement: ResidentStatement): number {
    return statement.lineItems.reduce((total, item) => total + item.amount, 0)
}

export function formatCurrency (amount: number): string {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
    }).format(amount)
}

export function formatPeriod (date: Date): string {
    return new Intl.DateTimeFormat('en-US', {
        month: 'long',
        year: 'numeric',
    }).format(date)
}

function escapeHtml (value: string): string {
    return value.replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    })[character]!)
}

export function buildStatementHtml (statement: ResidentStatement, date: Date): string {
    const lineItems = statement.lineItems.map(item => `
        <tr>
            <td>${escapeHtml(item.label)}</td>
            <td class="amount">${formatCurrency(item.amount)}</td>
        </tr>
    `).join('')

    return `
        <!doctype html>
        <html>
            <head>
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <style>
                    body { color: #17251f; font: 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; padding: 28px; }
                    .brand { color: #1c6847; font-size: 13px; font-weight: 700; letter-spacing: 2px; }
                    h1 { font-size: 25px; margin: 30px 0 8px; }
                    .muted { color: #68756e; }
                    .summary { background: #f2f6f2; border-radius: 12px; margin: 24px 0; padding: 18px; }
                    .summary strong { display: block; font-size: 25px; margin-top: 6px; }
                    table { border-collapse: collapse; width: 100%; }
                    th { color: #68756e; font-size: 11px; text-align: left; text-transform: uppercase; }
                    th, td { border-bottom: 1px solid #e7eae5; padding: 13px 0; }
                    .amount { text-align: right; white-space: nowrap; }
                    .total { font-size: 17px; font-weight: 700; }
                    .footer { color: #68756e; font-size: 12px; margin-top: 35px; }
                </style>
            </head>
            <body>
                <div class="brand">CONDO - CEDAR HOUSE</div>
                <h1>Monthly statement</h1>
                <div class="muted">${escapeHtml(formatPeriod(date))} - Unit ${escapeHtml(statement.unit)}</div>
                <div class="summary">
                    <span class="muted">Prepared for</span>
                    <strong>${escapeHtml(statement.name)}</strong>
                </div>
                <table>
                    <thead><tr><th>Charge</th><th class="amount">Amount</th></tr></thead>
                    <tbody>${lineItems}</tbody>
                    <tfoot><tr class="total"><td>Total due</td><td class="amount">${formatCurrency(calculateTotal(statement))}</td></tr></tfoot>
                </table>
                <div class="footer">Please contact your property manager if you have questions about a charge.</div>
            </body>
        </html>
    `
}
