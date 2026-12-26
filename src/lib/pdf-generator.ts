"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Candidate, ElectionOverview, Student } from "./types";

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
  scopeLabel: string
): void {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  // Header Banner
  doc.setFillColor(26, 26, 26);
  doc.roundedRect(14, 12, 182, 22, 4, 4, "F");

  doc.setFillColor(244, 78, 46);
  doc.roundedRect(18, 16, 14, 14, 3, 3, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("EV", 22, 25);

  doc.setFontSize(14);
  doc.text("COLLEGE ELECTION — VOTER CREDENTIALS LIST", 37, 21);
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
        "#",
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
      fontSize: 9,
      cellPadding: 3.5,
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
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 30, fontStyle: "bold" },
      2: { cellWidth: 48 },
      3: { cellWidth: 26 },
      4: { cellWidth: 30, font: "courier", fontStyle: "bold" },
      5: { cellWidth: 38, minCellHeight: 10 },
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
 * Generates a complete A4 Election Report PDF containing KPIs, point-wise results,
 * vector bar charts in Coral-Orange & Charcoal, and full class-wise vote breakdown.
 */
export function generateElectionReportPdf(
  overview: ElectionOverview,
  candidates: Candidate[]
): void {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  // Header
  doc.setFillColor(26, 26, 26);
  doc.roundedRect(14, 12, 182, 24, 4, 4, "F");
  doc.setFillColor(244, 78, 46);
  doc.roundedRect(18, 17, 14, 14, 3, 3, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("EV", 22, 26);
  doc.setFontSize(14);
  doc.text("OFFICIAL COLLEGE ELECTION REPORT", 37, 22);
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
