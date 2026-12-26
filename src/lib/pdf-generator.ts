"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import { Candidate, ElectionOverview, Student } from "./types";

export interface PdfBranding {
  collegeName?: string;
  collegeLogo?: string;
}

function cleanPdfText(val: string): string {
  return val
    .replace(/\u00C2(?=\s|$|\u00A0)/g, "")
    .replace(/[\u00A0\u200B-\u200D\uFEFF]/g, " ")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Generates an A4 printable PDF voter list with Admission Number, Name, Class,
 * Login Password, and an empty Signature column for manual sign-off.
 */
export function generateVoterListPdf(
  students: Student[],
  scopeLabel: string,
  branding?: PdfBranding
): void {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  // Header Banner
  doc.setFillColor(26, 26, 26);
  doc.roundedRect(14, 12, 182, 22, 4, 4, "F");

  if (branding?.collegeLogo && branding.collegeLogo.startsWith("data:image/")) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(18, 16, 14, 14, 3, 3, "F");
      doc.addImage(branding.collegeLogo, "PNG", 18.6, 16.6, 12.8, 12.8);
    } catch {
      doc.setFillColor(244, 78, 46);
      doc.roundedRect(18, 16, 14, 14, 3, 3, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.text("EV", 22, 25);
    }
  } else {
    doc.setFillColor(244, 78, 46);
    doc.roundedRect(18, 16, 14, 14, 3, 3, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("EV", 22, 25);
  }

  const titlePrefix =
    branding?.collegeName && branding.collegeName !== "Electra"
      ? cleanPdfText(branding.collegeName).toUpperCase()
      : "COLLEGE ELECTION";

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(`${titlePrefix} — VOTER CREDENTIALS LIST`, 37, 21);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(210, 213, 220);
  doc.text(
    `Scope: ${scopeLabel}  |  Total Voters: ${students.length}  |  Generated: ${new Date().toLocaleDateString()}`,
    37,
    28
  );

  const rows = students.map((s, idx) => [
    String(idx + 1),
    cleanPdfText(s.admission_number),
    cleanPdfText(s.name),
    cleanPdfText(s.class_name),
    s.login_password,
    "", // Empty signature column for manual sign-off
  ]);

  autoTable(doc, {
    startY: 40,
    head: [
      [
        "Sl. No.",
        "Admission No.",
        "Student Name",
        "Class",
        "Login Password",
        "Signature",
      ],
    ],
    body: rows,
    theme: "grid",
    styles: {
      fontSize: 9.5,
      cellPadding: 4,
      minCellHeight: 12,
      textColor: [26, 26, 26],
      lineColor: [225, 228, 234],
      lineWidth: 0.25,
      valign: "middle",
    },
    headStyles: {
      fillColor: [26, 26, 26],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 9,
    },
    columnStyles: {
      0: { cellWidth: 15, halign: "center", fontStyle: "bold" },
      1: { cellWidth: 28, fontStyle: "bold" },
      2: { cellWidth: 47 },
      3: { cellWidth: 24 },
      4: { cellWidth: 26, font: "courier", fontStyle: "bold" },
      5: { cellWidth: 42, minCellHeight: 12 },
    },
    alternateRowStyles: {
      fillColor: [248, 249, 251],
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(130, 135, 145);
      doc.text(
        `Page ${data.pageNumber} of ${pageCount}`,
        196,
        290,
        { align: "right" }
      );
      doc.text(
        "Confidential — Authorized Election Committee Use Only",
        14,
        290
      );
    },
  });

  const safeScope = scopeLabel.replace(/[^a-z0-9_-]/gi, "_").toLowerCase();
  doc.save(`voter-list-${safeScope}.pdf`);
}

/**
 * Generates an A4 printable PDF of Voter ID cards arranged 10 per A4 page (2 columns × 5 rows).
 * Each card displays the College Logo (if set), Photo frame, Name, Class, Admission Number,
 * 4-character Login Password, and a scannable Barcode/QR code for the Voting Portal scanner.
 */
export async function generateVoterIdCardsPdf(
  students: Student[],
  scopeLabel: string,
  branding?: PdfBranding
): Promise<void> {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const marginX = 10;
  const marginY = 10;
  const colGap = 6;
  const rowGap = 4;
  const cardW = (210 - marginX * 2 - colGap) / 2; // 92mm
  const cardH = (297 - marginY * 2 - rowGap * 4) / 5; // 52.2mm
  const cardsPerPage = 10;

  // Pre-generate QR/Barcode data URLs for all students (low error correction = simpler, easier-to-scan blocks)
  const origin =
    typeof window !== "undefined" ? window.location.origin : "";
  const qrDataUrls = await Promise.all(
    students.map((s) => {
      const payload = origin
        ? `${origin}/?a=${encodeURIComponent(s.admission_number)}&p=${encodeURIComponent(s.login_password)}`
        : `NV:${s.admission_number}:${s.login_password}`;
      return QRCode.toDataURL(payload, {
        width: 180,
        margin: 1,
        errorCorrectionLevel: "L",
        color: { dark: "#1A1A1A", light: "#FFFFFF" },
      }).catch(() => "");
    })
  );

  students.forEach((student, index) => {
    if (index > 0 && index % cardsPerPage === 0) {
      doc.addPage();
    }

    const posOnPage = index % cardsPerPage;
    const col = posOnPage % 2;
    const row = Math.floor(posOnPage / 2);

    const x = marginX + col * (cardW + colGap);
    const y = marginY + row * (cardH + rowGap);

    // Card outer shell
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(210, 214, 222);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, y, cardW, cardH, 3, 3, "FD");

    // Top dark charcoal header bar
    doc.setFillColor(26, 26, 26);
    doc.roundedRect(x, y, cardW, 10, 3, 3, "F");
    doc.rect(x, y + 6, cardW, 4, "F");

    // College Logo or Coral-orange EV badge
    if (branding?.collegeLogo && branding.collegeLogo.startsWith("data:image/")) {
      try {
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(x + 2.5, y + 1.8, 6.4, 6.4, 1.5, 1.5, "F");
        doc.addImage(
          branding.collegeLogo,
          "PNG",
          x + 2.7,
          y + 2,
          6,
          6
        );
      } catch {
        doc.setFillColor(244, 78, 46);
        doc.roundedRect(x + 2.5, y + 2, 6, 6, 1.5, 1.5, "F");
      }
    } else {
      doc.setFillColor(244, 78, 46);
      doc.roundedRect(x + 2.5, y + 2, 6, 6, 1.5, 1.5, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.5);
      doc.text("EV", x + 3.8, y + 6.1);
    }

    // Card Title
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text("NUSHA VOTER ID", x + 10.5, y + 6.2);

    // Class pill on right of header
    const cleanClass = cleanPdfText(student.class_name).slice(0, 14);
    doc.setFillColor(55, 55, 55);
    doc.roundedRect(x + cardW - 24, y + 2.2, 21.5, 5.5, 2, 2, "F");
    doc.setFontSize(6.5);
    doc.text(cleanClass, x + cardW - 13.25, y + 5.9, { align: "center" });

    // Photo frame on left
    const photoX = x + 3.5;
    const photoY = y + 12.5;
    const photoW = 21;
    const photoH = 25;
    doc.setFillColor(245, 246, 248);
    doc.setDrawColor(220, 224, 230);
    doc.setLineWidth(0.3);
    doc.roundedRect(photoX, photoY, photoW, photoH, 2, 2, "FD");

    if (student.photo_url && student.photo_url.startsWith("data:image/")) {
      try {
        doc.addImage(
          student.photo_url,
          "JPEG",
          photoX + 0.4,
          photoY + 0.4,
          photoW - 0.8,
          photoH - 0.8
        );
      } catch {
        doc.setFillColor(200, 205, 214);
        doc.circle(photoX + photoW / 2, photoY + 9, 3.6, "F");
        doc.roundedRect(photoX + 4.5, photoY + 14, 12, 6.5, 3, 3, "F");
      }
    } else {
      doc.setFillColor(200, 205, 214);
      doc.circle(photoX + photoW / 2, photoY + 9, 3.6, "F");
      doc.roundedRect(photoX + 4.5, photoY + 14, 12, 6.5, 3, 3, "F");
      doc.setTextColor(135, 140, 150);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(5.5);
      doc.text("PHOTO", photoX + photoW / 2, photoY + 23.3, {
        align: "center",
      });
    }

    // Student details in middle
    const infoX = x + 27;
    const cleanName = cleanPdfText(student.name).slice(0, 22);
    const cleanAdm = cleanPdfText(student.admission_number);

    doc.setTextColor(107, 114, 128);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(5.5);
    doc.text("VOTER NAME", infoX, y + 15);

    doc.setTextColor(26, 26, 26);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text(cleanName, infoX, y + 19.2);

    // Admission Number box
    doc.setFillColor(245, 246, 248);
    doc.roundedRect(infoX, y + 21.5, 21, 10.5, 1.5, 1.5, "F");
    doc.setTextColor(107, 114, 128);
    doc.setFontSize(5);
    doc.text("ADM. NO.", infoX + 1.5, y + 24.8);
    doc.setTextColor(26, 26, 26);
    doc.setFont("courier", "bold");
    doc.setFontSize(7.5);
    doc.text(cleanAdm.slice(0, 11), infoX + 1.5, y + 29.8);

    // Login Password box
    doc.setFillColor(255, 241, 237);
    doc.setDrawColor(244, 78, 46);
    doc.setLineWidth(0.25);
    doc.roundedRect(infoX + 22.5, y + 21.5, 21, 10.5, 1.5, 1.5, "FD");
    doc.setTextColor(244, 78, 46);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(5);
    doc.text("PASSWORD", infoX + 24, y + 24.8);
    doc.setTextColor(26, 26, 26);
    doc.setFont("courier", "bold");
    doc.setFontSize(8.5);
    doc.text(student.login_password, infoX + 24, y + 29.8);

    // Scannable QR / Barcode on right
    const qrUrl = qrDataUrls[index];
    if (qrUrl) {
      const qrX = x + cardW - 21;
      const qrY = y + 17;
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(225, 228, 234);
      doc.roundedRect(qrX - 0.8, qrY - 0.8, 19.6, 19.6, 1.5, 1.5, "FD");
      doc.addImage(qrUrl, "PNG", qrX, qrY, 18, 18);
      doc.setTextColor(120, 125, 135);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(4.5);
      doc.text("SCAN TO VOTE", qrX + 9, qrY + 21, { align: "center" });
    }

    // Bottom footer strip
    doc.setDrawColor(236, 238, 242);
    doc.line(x + 3.5, y + 41.5, x + cardW - 3.5, y + 41.5);
    doc.setTextColor(120, 125, 135);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.8);
    doc.text(
      branding?.collegeName
        ? `${cleanPdfText(branding.collegeName)} · Scan or enter ID to vote`
        : "Scan QR or enter Admission No. & Password to vote",
      x + 3.5,
      y + 46.2
    );
    doc.setFont("helvetica", "bold");
    doc.setTextColor(244, 78, 46);
    doc.text(`#${index + 1}`, x + cardW - 3.5, y + 46.2, { align: "right" });
  });

  const safeScope = scopeLabel.replace(/[^a-z0-9_-]/gi, "_").toLowerCase();
  doc.save(`nusha-voter-id-cards-10-per-a4-${safeScope}.pdf`);
}

/**
 * Generates a complete A4 Election Report PDF containing KPIs, point-wise results,
 * vector bar charts in Coral-Orange & Charcoal, and full class-wise vote breakdown.
 */
export function generateElectionReportPdf(
  overview: ElectionOverview,
  candidates: Candidate[],
  branding?: PdfBranding
): void {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  // Header
  doc.setFillColor(26, 26, 26);
  doc.roundedRect(14, 12, 182, 24, 4, 4, "F");
  if (branding?.collegeLogo && branding.collegeLogo.startsWith("data:image/")) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(18, 17, 14, 14, 3, 3, "F");
      doc.addImage(branding.collegeLogo, "PNG", 18.6, 17.6, 12.8, 12.8);
    } catch {
      doc.setFillColor(244, 78, 46);
      doc.roundedRect(18, 17, 14, 14, 3, 3, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text("EV", 22, 26);
    }
  } else {
    doc.setFillColor(244, 78, 46);
    doc.roundedRect(18, 17, 14, 14, 3, 3, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("EV", 22, 26);
  }
  const reportPrefix =
    branding?.collegeName && branding.collegeName !== "Electra"
      ? cleanPdfText(branding.collegeName).toUpperCase()
      : "OFFICIAL COLLEGE";
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13.5);
  doc.text(`${reportPrefix} ELECTION REPORT`, 37, 22);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(210, 213, 220);
  doc.text(
    `Generated on ${new Date().toLocaleString()}  |  Complete Results & Class-wise Breakdown`,
    37,
    29
  );

  // KPI Summary Boxes
  const kpis = [
    {
      label: "Total Votes Cast",
      value: String(overview.totalVotesCast),
      accent: true,
    },
    {
      label: "Registered Students",
      value: String(overview.totalStudents),
      accent: false,
    },
    {
      label: "Voter Turnout",
      value: `${overview.turnoutPercent.toFixed(1)}%`,
      accent: false,
    },
    {
      label: "Active Classes",
      value: String(overview.activeClassesCount),
      accent: false,
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = 14 + idx * 46.5;
    if (kpi.accent) {
      doc.setFillColor(244, 78, 46);
      doc.roundedRect(x, 42, 43, 20, 3, 3, "F");
      doc.setTextColor(255, 255, 255);
    } else {
      doc.setFillColor(245, 246, 248);
      doc.setDrawColor(236, 238, 242);
      doc.roundedRect(x, 42, 43, 20, 3, 3, "FD");
      doc.setTextColor(26, 26, 26);
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(kpi.label, x + 4, 48.5);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(kpi.value, x + 4, 57.5);
  });

  // Point-wise & Visual Bar Chart Results per Position
  let cursorY = 70;
  doc.setTextColor(26, 26, 26);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Position-wise Results & Vote Distribution", 14, cursorY);
  cursorY += 5;

  overview.positions.forEach((pos) => {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(236, 238, 242);
    doc.roundedRect(14, cursorY, 182, 34, 3, 3, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(26, 26, 26);
    doc.text(`${pos.position} (${pos.totalVotes} votes)`, 18, cursorY + 7);

    pos.candidates.forEach((cand, cIdx) => {
      const barY = cursorY + 12 + cIdx * 10;
      const isLeader =
        pos.candidates.length > 1 &&
        cand.votes > 0 &&
        cand.votes >= Math.max(...pos.candidates.map((c) => c.votes));

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(26, 26, 26);
      doc.text(`${cand.name} (${cand.department || "General"})`, 18, barY + 4);

      // Background track
      const trackX = 88;
      const trackW = 74;
      doc.setFillColor(242, 243, 245);
      doc.roundedRect(trackX, barY, trackW, 5.5, 2, 2, "F");

      // Filled bar in Coral-Orange (Slot 1 / Leader) or Charcoal (Slot 2)
      const fillW = Math.max(
        cand.votes > 0 ? 3 : 0,
        (cand.percentage / 100) * trackW
      );
      if (cand.slot === 1 || isLeader) {
        doc.setFillColor(244, 78, 46);
      } else {
        doc.setFillColor(26, 26, 26);
      }
      if (fillW > 0) {
        doc.roundedRect(trackX, barY, fillW, 5.5, 2, 2, "F");
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(26, 26, 26);
      doc.text(
        `${cand.votes} pts (${cand.percentage.toFixed(1)}%)`,
        192,
        barY + 4.2,
        { align: "right" }
      );
    });

    cursorY += 38;
  });

  // Class-wise Result Breakdown Table
  if (cursorY > 215) {
    doc.addPage();
    cursorY = 18;
  } else {
    cursorY += 4;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(26, 26, 26);
  doc.text("Class-wise Vote Breakdown", 14, cursorY);

  const orderedCandidates = [...candidates].sort((a, b) => {
    const order = { President: 0, Secretary: 1, Treasurer: 2 };
    return order[a.position] - order[b.position] || a.slot - b.slot;
  });

  const tableHead = [
    "Class",
    "Turnout",
    ...orderedCandidates.map(
      (c) => `${c.name.split(" ")[0]}\n(${c.position.slice(0, 4)}.)`
    ),
  ];

  const tableBody = overview.classBreakdown.map((cls) => [
    cls.className,
    `${cls.votedStudents}/${cls.totalStudents} (${cls.turnoutPercent.toFixed(0)}%)`,
    ...orderedCandidates.map((c) => String(cls.candidateVotes[c.id] || 0)),
  ]);

  autoTable(doc, {
    startY: cursorY + 4,
    head: [tableHead],
    body: tableBody,
    theme: "grid",
    styles: {
      fontSize: 8,
      cellPadding: 2.5,
      textColor: [26, 26, 26],
      lineColor: [225, 228, 234],
      halign: "center",
    },
    headStyles: {
      fillColor: [26, 26, 26],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.5,
    },
    columnStyles: {
      0: { halign: "left", fontStyle: "bold" },
      1: { halign: "left" },
    },
    alternateRowStyles: {
      fillColor: [248, 249, 251],
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(130, 135, 145);
      doc.text(`Page ${data.pageNumber} of ${pageCount}`, 196, 290, {
        align: "right",
      });
    },
  });

  doc.save("college-election-full-report.pdf");
}
