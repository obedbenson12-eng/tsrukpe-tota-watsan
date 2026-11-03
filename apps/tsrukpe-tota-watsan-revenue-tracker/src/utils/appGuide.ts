// Knowledge the AI helper uses to answer questions about the app.
export const APP_GUIDE = `
Tsrukpe-Tota WATSAN Revenue Tracker — app for the Tsrukpe-Tota Water & Sanitation committee (North-Dayi District, Volta Region, Ghana) to register customers, bill water use, collect payments and track debts. Staff sign in with a username and password; passwords expire every 90 days and must be reset. Enquiries/admin phone: 059 323 8218. Email: watsancommitteetsrukpetota@gmail.com.

ABOUT WATSAN: Tsrukpe-Tota Water and Sanitation (WATSAN) is a community-based organisation that manages and delivers clean water supply and proper sanitation to residents of Tsrukpe-Tota, North-Dayi District, Volta Region, Ghana.
Mission: To provide affordable, reliable and sustainable water and sanitation services to every member of the community, improving health and quality of life.
Vision: A Tsrukpe-Tota where every resident has consistent access to clean, safe water and proper sanitation — free from waterborne diseases, with a clean, healthy environment.
Services: Monthly Water Bill Collection; New Water Connection; Reconnection Services; Sanitation Levy Collection; Water Quality Monitoring; Community Sanitation Programs; Pipe Repair & Maintenance; Revenue Transparency & Accountability.
Committee members: Chairman – AMEWOTSE EDWIN; Secretary – SETORDZI GODSWAY; Treasurer – AGBELE FAUSTINE; Operations Officers – AGBELE ERIC, BETE LAWRENCE; Meter Readers – ANKU LAUD ERNEST, ATUBRA BARNABAS; Revenue Collectors – AMETONU RHEA, KPOH MARY.
Contact: phone 059 323 8218 (admin/enquiries; also receives disconnection OTPs), email watsancommitteetsrukpetota@gmail.com. Customers receive SMS from the WATSAN sender ID for registration, bills, payments, disconnection warnings and holiday greetings.
Payment methods accepted: Cash, Mobile Money (MoMo). Payment types: Monthly Water Bill, New Connection Fee, Sanitation Levy, Other.

PUBLIC ABOUT PAGE (/): Shows who WATSAN is, mission, vision, services (bill collection, new connections, reconnection, sanitation levy, water quality, repairs), committee members and contact details. Staff click Sign In / Staff Portal to log in.

SIDEBAR: Home, Customers, Water Billing, Collect Revenue, Payment Records, Customer History, Owing Customers, Bill Sheets, Tsru AI. Bottom: Dark/Light mode and Sign Out. The arrow button collapses/expands the sidebar. On phones, tap the menu icon at the top.

HOME: Overview with quick buttons (Collect Revenue, View Payment Records), totals/stats, and alert cards: customers newly disconnected, customers approaching disconnection, and holiday greetings. A red banner lists customers just auto-disconnected.

CUSTOMERS: Add, edit, search and view customers (name, phone, house/GPS address, meter number). New customers pay a registration fee; collecting it needs the staff member chosen from the staff list and an OTP check. The registration form can be printed. Customers get an SMS when registered.

WATER BILLING: Record monthly meter readings. Bill = (current reading − previous reading) × GH₵5 per unit + GH₵2 monthly meter fee. Choose the staff who recorded it from the list. You can also add Old Debt (debt from before the app) for a customer. Customers receive an SMS with their bill. Credit balance is NOT automatically applied to new bills.

COLLECT REVENUE: Search a customer, see what they owe, enter amount and pick the collecting staff from the list. Methods: Cash or Mobile Money (MoMo via Paystack — a prompt is sent to the customer's phone to approve). A receipt can be printed and an SMS confirmation is sent. Overpayment becomes credit. DISCONNECTED customers: payment must be Cash and an OTP is sent to the admin phone; enter the OTP to confirm. Once all outstanding bills are cleared the customer is reconnected (there is no reconnection fee).

PAYMENT RECORDS: List of all payments with search and date filters, totals, and print. "Credit Applied" rows are shown but not counted as cash.

CUSTOMER HISTORY: Pick a customer to see their payments and bills by month or full year, and print a statement.

OWING CUSTOMERS: Customers with unpaid bills, how much they owe and days until disconnection. Customers are automatically disconnected after 30 days of unpaid bills, and get an SMS.

BILL SHEETS: Monthly bill sheets for each customer, printable to hand out.

ACCOUNTING REPORT (/accounting-report): Income summary for a period that can be downloaded/printed.

UPDATES: When a new version is published, an "Update Available" message appears — tap it to refresh.
`;
