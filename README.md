# STAT. | Hospital Workflow Manager



![Version](https://img.shields.io/badge/version-v2.2-blue) ![Status](https://img.shields.io/badge/status-production-success) ![Tech Stack](https://img.shields.io/badge/tech-React%2019%20%7C%20Supabase%20%7C%20Tailwind%204-blueviolet) ![PWA](https://img.shields.io/badge/PWA-Optimized-success) ![Localization](https://img.shields.io/badge/lang-ES_Medical-00C09E)

> **"La medicina ocurre en milisegundos. Tu software también debería hacerlo."**

**STAT.** es una aplicación de gestión hospitalaria de alto rendimiento, diseñada por y para médicos. Más que una lista de tareas, es un **EHR (Electronic Health Record) ligero y dinámico** enfocado en la ejecución clínica. Optimiza el flujo de trabajo diario de los equipos de hospitalización, reduce la carga cognitiva y erradica la pérdida de información durante los pases de guardia.

---

## 🏥 El Problema Clínico
La gestión de pacientes hospitalizados suele depender de sistemas analógicos y fragmentados (notas en papel, mensajería no segura, memoria humana). Esto genera:
* Pérdida de tareas y retrasos diagnósticos.
* Fricción y riesgo médico en la entrega de guardia.
* Imposibilidad de auditar la ejecución de indicaciones en tiempo real.

## ⚡ La Solución (v2.2)
STAT. centraliza la sala en una interfaz colaborativa de latencia cero. Está construida bajo principios **Mobile-First** y **UI Defensiva**, diseñada para operar al pie de la cama o en la estación de enfermería bajo cualquier condición de red.

### ✨ Funcionalidades Principales & Características Técnicas

#### 🚀 Colaboración de Latencia Cero (Optimistic UI)
* **Sincronización Realtime (Supabase):** Implementación de WebSockets bidireccionales para un estado global compartido.
* **Mutaciones Optimistas:** Patrón de diseño "Trust but Verify" que elimina la latencia percibida. Las interacciones (check/uncheck, creación de tareas) se reflejan instantáneamente en la UI local mientras se reconcilian de forma asíncrona en la base de datos, garantizando cero *Drift de Estado*.

#### 🔄 Gestión de Flujo de Trabajo
* **Categorización Clínica:** Clasificación visual de tareas (Laboratorio 🧪, Imágenes 🩻, Interconsulta 🩺, Procedimientos, Trámites).
* **Tipos de Trabajo Inteligente:** Distinción arquitectónica entre tareas clínicas (requieren validación en 3 pasos) y administrativas (check simple).
* **Traducción Médica Nativa:** Interfaz localizada al 100% en Español Médico Profesional, minimizando la carga cognitiva.

#### ⏳ Navegación Temporal
* **Snapshots Diarios Inmutables:** El sistema aísla y guarda el estado exacto de las tareas por día para auditorías precisas.
* **Carry-Over Inteligente:** Motor de migración de tareas de un clic para trasladar pendientes al día actual, eliminando la transcripción manual.

#### 📱 Experiencia Clínica
* **Progressive Web App (PWA):** Instalable en iOS y Android. Sin red abre la aplicación, pero nunca guarda datos de pacientes en el equipo.
* **Modo Noche y Movimiento Reducido:** La interfaz sigue el tema y las preferencias de accesibilidad del dispositivo.
* **Cambios de Colegas a la Vista:** Una tarea que otra persona crea o actualiza se resalta un momento en pantalla.
* **UI Liquida:** Grilla responsiva conservadora que evita la colisión visual de datos en pantallas clínicas densas.
* **Hand-off Inteligente:** Generación automatizada de reportes de guardia compactos, listos para pegar y conformes a estándares de comunicación segura.

---

## 🛠️ Arquitectura y Tech Stack

Construido para escalar en entornos hospitalarios de alta demanda:

* **Frontend:** [React](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) (Tipado estricto para seguridad de datos médicos).
* **State Management:** Context API + Custom Hooks para segregación lógica.
* **Build Engine:** [Vite](https://vitejs.dev/) (HMR ultrarrápido).
* **UI/UX:** [Tailwind CSS](https://tailwindcss.com/) (Sistema utilitario de diseño) + componentes propios.
* **Backend & Database:** [Supabase](https://supabase.com/) (PostgreSQL + RLS Policies + Realtime Subscriptions).
* **Deployment:** [Vercel](https://vercel.com/) (Edge Network & CI/CD pipeline).

---

## 🚀 Estado y Roadmap de STAT.

Funcionalidades desplegadas en **v2.2**:

- [✅ Activo] **Arquitectura Multi-Servicio:** Aislamiento por `ward_id` en consultas, mutaciones y canales Realtime para operar múltiples pabellones (Ej: Medicina Interna, Cirugía General) de forma independiente.
- [✅ Activo] **Módulo EVOS & BH:** Matriz de seguimiento diario en tiempo real para Balances Hídricos, Notas de Evolución y médico encargado por cama.

Próximos módulos en desarrollo:

- [🏃 En Progreso] **Patient Deep Dive:** Vista longitudinal individualizada (Línea de tiempo clínica y archivos adjuntos).
- [🏃 En Progreso] **POCUS Integration:** Módulo para documentar y asociar hallazgos ecográficos *Point-of-Care* directamente a la cama del paciente.
- [🏃 En Progreso] **Clinical Intelligence:** Dashboards analíticos para Jefaturas de Servicio (Métricas de estancia y eficiencia de resolución).

---

## 💻 Entorno de Desarrollo Local

Instrucciones para desplegar el entorno clínico localmente:

1.  **Clonar el repositorio:**
    ```bash
    git clone https://github.com/javi-lama/stat-hospital.git
    ```
2.  **Instalar dependencias:**
    ```bash
    npm ci
    ```
3.  **Iniciar la base de datos local** (requiere Docker y la [CLI de Supabase](https://supabase.com/docs/guides/local-development)):
    ```bash
    supabase start
    ```
    Crea el esquema desde `supabase/migrations` y carga pacientes ficticios. Los usuarios de prueba están en `supabase/seed.sql`.
4.  **Iniciar la aplicación contra esa base:**
    ```bash
    npm run dev:local
    ```

Para usar otro proyecto de Supabase, define `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en `.env.local` y ejecuta `npm run dev`. En Vercel son obligatorias: sin ellas el build falla.

Las reglas para contribuir (estructura, datos clínicos y migraciones) están en [`AGENTS.md`](AGENTS.md).

---

<div align="center">
  <p>Engineered for High-Performance Medicine by <strong>Divini Technologies</strong></p>
  <p>Lima, Perú 🇵🇪 | 2026</p>
</div>