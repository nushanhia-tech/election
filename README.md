# Electra — College Election & Student Voting Portal

A responsive College Election Management & Student Voting web application built with **Next.js (App Router)**, **Supabase (PostgreSQL)**, **Tailwind CSS**, **Web Audio API** (EVM-style audio feedback), and **jsPDF**.

## Features
- **Admin Portal (`/admin`)**:
  - Protected by Admin Login (`ADMIN_USERNAME` / `ADMIN_PASSWORD`).
  - **Overview**: Bento-grid KPIs, turnout progress bar, class-wise bar chart, and live voter activity table.
  - **Candidates**: Setup 2 candidates each for **President**, **Secretary**, and **Treasurer** with live **Choose Photo** preview and Charcoal/Coral card styling.
  - **Students**: Bulk CSV/Excel upload (`Admission Number`, `Name`, `Class`) with automatic unique password generation, live search/class filter, and A4 **Voter List PDF** generator (All Students & Class-wise) with an empty `Signature` column.
  - **Results & Reports**: Live point-wise counts, Coral-Orange & Charcoal bar/donut charts, class-wise vote breakdown, and **Full Election Report PDF** download.
  - **Settings (Danger Zone)**: Wipe all data with strict case-sensitive confirmation (`DELETE ALL DATA`).
- **Student Voting Portal (`/`)**:
  - Student login with `Admission Number` + auto-generated `Login Password` (duplicate voting blocked).
  - 3-step ballot (**President → Secretary → Treasurer**) with loud Web Audio API EVM-style beeps on **Next** and a distinct dual-tone confirmation beep on **Submit Vote**.
  - Post-voting **Thank You** screen with **Another Election / Next Voter** session reset.

## Setup
1. **Create a Supabase Project** and run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor.
2. **Configure Environment Variables** (`.env.local` locally, or in Vercel Project Settings):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   ADMIN_USERNAME=admin
   ADMIN_PASSWORD=election2026
   SESSION_SECRET=your-random-32-char-secret
   ```
3. **Run Locally**:
   ```bash
   npm install
   npm run dev
   ```
