// lib/receiptPdf.ts
// Professional receipt PDF generator (browser only)

type ReceiptStudent = {
  id: string | number;
  student_id: string;
  student_name?: string | null;
  class?: string | null;
  batch?: string | null;
};

type ReceiptPayment = {
  month: string;
  year: number | string;
  amount?: number | string | null;
  payment_method?: string | null;
  transaction_id?: string | null;
};

const VERIFY_BASE_URL =
  "https://thecuriousclassroom.vercel.app/student/verify";

function show(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "N/A";
  return String(value);
}

export async function createReceiptPdf({
  student,
  payment,
  receiptId,
}: {
  student: ReceiptStudent;
  payment: ReceiptPayment;
  receiptId: string;
}) {
  const [{ default: jsPDF }, { default: QRCode }] = await Promise.all([
    import("jspdf"),
    import("qrcode"),
  ]);

  // ---------- সার্ভার থেকে টোকেন আনা ----------
  const tokenResponse = await fetch("/api/receipt-token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ receipt: receiptId, studentId: student.id }),
    cache: "no-store",
  });

  const tokenResult = await tokenResponse.json().catch(() => null);

  if (!tokenResponse.ok || !tokenResult?.success || !tokenResult?.token) {
    throw new Error("Receipt verification token could not be created.");
  }

  const verifyUrl =
    `${VERIFY_BASE_URL}` +
    `?receipt=${encodeURIComponent(receiptId)}` +
    `&token=${encodeURIComponent(tokenResult.token)}`;

  const qrImage = await QRCode.toDataURL(verifyUrl, {
    width: 320,
    margin: 2,
    errorCorrectionLevel: "M",
  });

  // ---------- PDF শুরু ----------
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const navy: [number, number, number] = [8, 13, 25];
  const blue: [number, number, number] = [37, 99, 235];
  const dark: [number, number, number] = [30, 41, 59];
  const muted: [number, number, number] = [100, 116, 139];

  // ---------- লোগো লোড ----------
  const logo = new window.Image();
  const logoLoaded = await new Promise<boolean>((resolve) => {
    logo.onload = () => resolve(true);
    logo.onerror = () => resolve(false);
    logo.src = "/logo.png";
  });

  let logoData: string | null = null;

  if (logoLoaded) {
    const canvas = document.createElement("canvas");
    canvas.width = logo.naturalWidth;
    canvas.height = logo.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(logo, 0, 0, canvas.width, canvas.height);
      logoData = canvas.toDataURL("image/png");
    }

    // ---------- ওয়াটারমার্ক ----------
    const wmCanvas = document.createElement("canvas");
    wmCanvas.width = logo.naturalWidth;
    wmCanvas.height = logo.naturalHeight;
    const wmCtx = wmCanvas.getContext("2d");
    if (wmCtx) {
      wmCtx.globalAlpha = 0.07;
      wmCtx.drawImage(logo, 0, 0, wmCanvas.width, wmCanvas.height);
      const wmData = wmCanvas.toDataURL("image/png");
      const ratio = Math.min(
        155 / logo.naturalWidth,
        105 / logo.naturalHeight
      );
      const wmWidth = logo.naturalWidth * ratio;
      const wmHeight = logo.naturalHeight * ratio;
      doc.addImage(
        wmData,
        "PNG",
        (pageWidth - wmWidth) / 2,
        108,
        wmWidth,
        wmHeight
      );
    }
  }

  // ---------- হেডার ----------
  doc.setFillColor(...navy);
  doc.rect(0, 0, pageWidth, 54, "F");
  doc.setFillColor(...blue);
  doc.rect(0, 53, pageWidth, 1.5, "F");

  if (logoData) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(15, 12, 37, 30, 3, 3, "F");
    const ratio = Math.min(31 / logo.naturalWidth, 24 / logo.naturalHeight);
    const w = logo.naturalWidth * ratio;
    const h = logo.naturalHeight * ratio;
    doc.addImage(logoData, "PNG", 15 + (37 - w) / 2, 12 + (30 - h) / 2, w, h);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.setTextColor(255, 255, 255);
  doc.text("The Curious Classroom", 128, 22, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(180, 204, 255);
  doc.text("Academic Excellence Through Curiosity", 128, 31, {
    align: "center",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text("OFFICIAL PAYMENT RECEIPT", 128, 41, { align: "center" });

  // ---------- Receipt Information ----------
  doc.setFillColor(240, 245, 255);
  doc.setDrawColor(220, 230, 250);
  doc.roundedRect(15, 64, 180, 31, 3, 3, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...dark);
  doc.text("RECEIPT INFORMATION", 22, 73);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Receipt ID: ${receiptId}`, 22, 82);

  const generatedDate = new Date().toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
  });
  doc.text(`Generated: ${generatedDate}`, 22, 89);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(22, 163, 74);
  doc.text("PAID", 183, 80, { align: "right" });

  // ---------- Student Information ----------
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...dark);
  doc.text("STUDENT INFORMATION", 15, 104);

  doc.setDrawColor(225, 232, 242);
  doc.roundedRect(15, 111, 180, 50, 3, 3, "S");

  doc.setFontSize(9);

  const studentRows = [
    ["Student Name", show(student.student_name)],
    ["Student ID", show(student.student_id)],
    ["Class", show(student.class)],
    ["Batch", show(student.batch)],
  ];

  studentRows.forEach((row, index) => {
    const y = 122 + index * 11;
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...muted);
    doc.text(row[0], 23, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...dark);
    doc.text(":", 57, y);
    const lines = doc.splitTextToSize(row[1], 125);
    doc.text(lines[0] || "N/A", 63, y);
  });

  // ---------- Payment Details ----------
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...dark);
  doc.text("PAYMENT DETAILS", 15, 172);

  doc.setDrawColor(225, 232, 242);
  doc.roundedRect(15, 179, 180, 53, 3, 3, "S");

  const paymentRows = [
    ["Month", `${payment.month} ${payment.year}`],
    ["Amount", `BDT ${show(payment.amount)}`],
    ["Method", show(payment.payment_method)],
    ["Transaction", show(payment.transaction_id)],
  ];

  paymentRows.forEach((row, index) => {
    const y = 189 + index * 11;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...muted);
    doc.text(row[0], 22, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...dark);
    doc.text(":", 53, y);
    const lines = doc.splitTextToSize(row[1], 90);
    doc.text(lines[0] || "N/A", 59, y);
  });

  // ---------- QR ----------
  doc.addImage(qrImage, "PNG", 157, 184, 30, 30);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...muted);
  doc.text("Scan to verify", 172, 221, { align: "center" });

  // ---------- Note ----------
  doc.setFontSize(9);
  doc.setTextColor(...muted);
  doc.text(
    "This is a digitally generated payment receipt.",
    pageWidth / 2,
    242,
    { align: "center" }
  );

  // ---------- Footer ----------
  doc.setDrawColor(220, 228, 240);
  doc.line(15, 249, 195, 249);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...blue);
  doc.text("PREPARED & AUTHORIZED BY", 15, 258);

  doc.setFontSize(11);
  doc.setTextColor(...dark);
  doc.text("MD. Mahfuz Shaharia Shishir", 15, 268);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...muted);
  doc.text("CEO & Founder", 15, 276);
  doc.text("The Curious Classroom", 15, 284);

  doc.setFontSize(8);
  doc.text("Page 1 of 1", pageWidth - 15, pageHeight - 10, {
    align: "right",
  });

  // ---------- Save ----------
  const safeReceiptId = receiptId.replace(/[^a-zA-Z0-9_-]/g, "_");
  doc.save(`TCCS_Receipt_${safeReceiptId}.pdf`);
}