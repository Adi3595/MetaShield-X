# MetaShield-X: Frontend Architecture & UI/UX Layer

This document specifically covers the architecture, technologies, and design philosophy of the "Command Center"—the frontend visual layer of MetaShield-X.

## 1. Directory Structure & Technologies

**Location**: `frontend/`
**Core Technologies**:
- **Next.js 16 (App Router + Turbopack)**: The core React framework. We utilize the `src/app/` directory for routing.
- **Tailwind CSS v4**: Utility-first CSS framework for rapid, responsive styling across viewports.
- **Three.js (`HeroThreeCanvas.tsx`)**: Interactive 3D metallic tile field in the hero section using `MeshPhysicalMaterial` (clearcoat + metallic reflections) and a 3-stop shiny metallic red palette (`#4D0008` Dark Base, `#E6001E` Vibrant Red, `#FFD6DA` Bright Glint) driven by cursor movement.
- **GSAP + ScrollTrigger & Lenis**: Smooth scrolling and scroll-driven reveal choreography.
- **Framer Motion**: An animation library for React used to create cinematic, fluid micro-interactions.
- **TypeScript**: Ensures type safety across all React components and API fetching logic.

## 2. Design Philosophy: The Avant-Garde "Awwwards" Aesthetic

Cybersecurity dashboards are traditionally dense, spreadsheet-like interfaces. This leads to **Analyst Alert Fatigue**—a psychological phenomenon where analysts ignore warnings because their screens are constantly cluttered with sterile data.

**The Solution:**
We abandoned the traditional "dashboard" look and engineered an **Avant-Garde Cinematic Ledger**.
1. **The Palette**: We use Absolute Carbon Black (`#111111`) to reduce eye strain, paired with piercing Electric Chartreuse (`#D4FF00`) exclusively for high-priority alerts.
2. **Typography**: We mix massive editorial typography (Playfair Display) with technical geometric fonts (Space Grotesk). Sizing text up to `12vw` creates a structural, high-end feel.
3. **Motion**: Using Framer Motion, elements don't just "appear"—they slide, stagger, and assemble themselves fluidly, making the UI feel like a futuristic Heads Up Display (HUD).

## 3. Core Pages & Components

### `frontend/src/app/page.tsx` (The Hero Landing)
This is the entry point. It combines a responsive editorial layout with `HeroThreeCanvas.tsx` (an interactive 3D metallic red tile grid that lifts and reflects along a kite/pyramid cursor field), a responsive `Navbar.tsx` with mobile navigation, and floating metric panels (`backdrop-blur-md`).

### Brand & Accessibility Assets
- `src/app/icon.svg`, `src/app/favicon.ico`, `src/app/apple-icon.png`, and `src/app/manifest.webmanifest` provide full brand and PWA icon coverage.
- `tests/ui-a11y.test.mjs` (`npm test`) verifies route rendering, semantic landmarks, form label bindings, reduced-motion CSS rules, and brand asset delivery.

### `frontend/src/app/dashboard/page.tsx` (The Cinematic Ledger)
This replaces the standard "Data Table". 
- It maintains a React `useState` array to store a live stream of telemetry events.
- An asynchronous `fetchEvent` function polls the Python Backend API (`http://localhost:8000/api/v1/events`).
- The incoming data is rendered using `<AnimatePresence>` from Framer Motion, ensuring that as new network logs arrive, they smoothly spring into view from the top while old logs fade out at the bottom.

### Component Reusability (`src/components/ui/`)
- **`Card.tsx`**: A structural container that enforces 1px grid borders without relying on artificial drop-shadows.
- **`MetricBox.tsx`**: Specialized, highly legible KPI boxes that change color dynamically (e.g., flashing red if an anomaly is detected).

## 4. How the Frontend Connects to the Backend

The frontend is entirely decoupled from the backend. It acts as a pure presentation layer. 
Inside the dashboard, the `useEffect` hook triggers a continuous polling mechanism. It sends a structured JSON payload (containing a timestamp, Source IP, Dest IP, and Protocol) to the FastAPI server. It awaits the mathematical classification (Safe vs Threat) and immediately updates the React state to render the cinematic ledger.
