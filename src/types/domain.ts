export type PaymentStatus = "waiting_payment" | "waiting_review" | "approved" | "rejected" | "expired";
export type StaffRole = "admin" | "verifier" | "scanner";

export type Participant = {
  id: string;
  eventId: string;
  registrationNumber: string;
  fullName: string;
  email: string;
  phone: string;
  institution: string;
  participantType: "student" | "general";
  createdAt: string;
};

export type Ticket = {
  id: string;
  participantId: string;
  ticketNumber: string;
  issuedAt: string;
  revokedAt: string | null;
};
