export const eventConfig = {
  slug: "pin-11",
  name: "Pekan Ilmiah Nasional",
  edition: 11,
  organizer: "UKM Penelitian Universitas Lampung",
  date: "2026-09-20T09:00:00+07:00",
  dateStatus: "tentative" as const,
  venue: "Gedung Serba Guna (GSG) Universitas Lampung",
  capacity: { minimum: 500, maximum: 1000 },
  ticketPrice: process.env.NEXT_PUBLIC_TICKET_PRICE ? Number(process.env.NEXT_PUBLIC_TICKET_PRICE) : null,
  paymentAccount: process.env.NEXT_PUBLIC_PAYMENT_ACCOUNT_NUMBER ? {
    bankName: process.env.NEXT_PUBLIC_PAYMENT_BANK_NAME ?? "",
    accountNumber: process.env.NEXT_PUBLIC_PAYMENT_ACCOUNT_NUMBER,
    accountHolder: process.env.NEXT_PUBLIC_PAYMENT_ACCOUNT_HOLDER ?? "",
  } : null,
  paymentWindowHours: 24,
  testMode: process.env.NEXT_PUBLIC_TEST_MODE === "true",
  colors: {
    primary: "#08853D",
    secondary: "#82BDE7",
    accent: "#FDF87B",
  },
};

export type EventConfig = typeof eventConfig;
