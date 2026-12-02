/* ==========================================================================
   RT WebSpace — Contact page configuration
   --------------------------------------------------------------------------
   Everything you may want to change lives here: contact details, the form
   service, prices, package page allowances, budget ranges and currencies.
   All prices are in USD. Ranges are [low, high]. Nothing here is secret.
   ========================================================================== */
(function (root) {
  'use strict';

  root.RTW_CONTACT = {

    /* -------------------------------------------------- Contact details */
    contact: {
      email: 'rubaiat.webspace@gmail.com',
      whatsapp: '8801830579577',                       // international format, digits only
      whatsappMessage: "Hi Rubaiat, I found RT WebSpace and I'd like to talk about a website.",
      facebook: 'https://www.facebook.com/rt.webspace',
      instagram: '',                                   // CONFIG: ADD-INSTAGRAM-URL — the Instagram card stays hidden until this is filled in
      ownerTimezone: 'Asia/Dhaka',
      ownerTimezoneLabel: 'Bangladesh time (Dhaka, GMT+6)',
    },

    /* -------------------------------------------------- Form delivery
       FormSubmit, native POST with robot verification. The first submission sends an activation
       email to the address below; nothing is delivered until it is activated.
       After activating you may replace the address with the random alias
       FormSubmit emails you, e.g. 'https://formsubmit.co/abc123…'. */
    delivery: {
      provider: 'FormSubmit',
      endpoint: 'https://formsubmit.co/rubaiat.webspace@gmail.com',
      // CONFIG: FORMSUBMIT-RETURN-URL — replace the empty placeholder after deployment
      // with the complete HTTPS address of contact.html on this site's own origin.
      // No preview address, old portfolio domain or automatic fallback is used.
      returnUrl: 'https://rt-webspace.netlify.app/contact.html',
      // Native POST and enabled reCAPTCHA are required for FormSubmit autoresponse.
      clientAcknowledgment: true,
      // Typical reply time shown to clients. Leave null until you are sure of it.
      responseTime: null,                              // e.g. 'within 2 business days'
      timeoutMs: 20000,
    },

    /* -------------------------------------------------- Exchange rates */
    rates: {
      provider: 'Frankfurter',
      url: 'https://api.frankfurter.dev/v2/rates',     // blended daily reference rates; v2 covers BDT and AED
      cacheHours: 12,
      currencies: [
        { code: 'USD', name: 'US dollar' },
        { code: 'EUR', name: 'Euro' },
        { code: 'GBP', name: 'British pound' },
        { code: 'BDT', name: 'Bangladeshi taka' },
        { code: 'INR', name: 'Indian rupee' },
        { code: 'CAD', name: 'Canadian dollar' },
        { code: 'AUD', name: 'Australian dollar' },
        { code: 'AED', name: 'UAE dirham' },
        { code: 'JPY', name: 'Japanese yen' },
      ],
    },

    /* -------------------------------------------------- Pricing (USD) */
    pricing: {
      projectTypes: [
        { id: 'business',  label: 'Business website',  range: [400, 600], includedPages: 5, note: 'A complete site for a company or service.' },
        { id: 'landing',   label: 'Landing page',      range: [200, 300], includedPages: 1, note: 'One focused page for a launch, offer or campaign.' },
        { id: 'portfolio', label: 'Portfolio website', range: [300, 450], includedPages: 3, note: 'Show your work, story and services.' },
        { id: 'custom',    label: 'Custom website',    range: [500, 800], includedPages: 5, note: 'Something unusual, built around your idea.' },
        { id: 'redesign',  label: 'Website redesign',  range: [250, 550], includedPages: 5, note: 'A fresh design for a site you already have.' },
      ],

      // Page-count choices. "Not sure" charges no extra pages until it is reviewed.
      pageCounts: [
        { id: 'p1',     label: '1 page',      min: 1, max: 1 },
        { id: 'p2-4',   label: '2–4 pages',   min: 2, max: 4 },
        { id: 'p5-7',   label: '5–7 pages',   min: 5, max: 7 },
        { id: 'p8',     label: '8+ pages',    min: 8, max: 8, openEnded: true },
        { id: 'unsure', label: 'Not sure yet', unsure: true },
      ],

      // Pages beyond the package allowance.
      extraPage: {
        standard: { label: 'Standard additional page',      range: [40, 60] },
        complex:  { label: 'Complex/custom additional page', range: [70, 100] },
      },

      // Included in every package — never charged separately.
      included: [
        'Responsive layout', 'Mobile navigation', 'Hero section', 'About section',
        'Services or relevant content section', 'Footer', 'Basic on-page SEO structure',
        'Basic performance optimization', 'Contact links where applicable',
      ],

      // Paid development features (complexity applies to these).
      // Content writing, analytics and SEO are listed once, under services, so they can never be charged twice.
      features: [
        { id: 'contact-form', label: 'Contact / inquiry form',   range: [30, 50] },
        { id: 'whatsapp',     label: 'WhatsApp integration',     range: [10, 20], note: 'Click-to-chat button with a ready message.' },
        { id: 'gallery',      label: 'Image gallery',            range: [20, 40] },
        { id: 'testimonials', label: 'Testimonials section',     range: [15, 30] },
        { id: 'animations',   label: 'Advanced animations',      range: [30, 60] },
        { id: 'calculator',   label: 'Interactive calculator',   range: [50, 100] },
        { id: 'filtering',    label: 'Advanced filtering',       range: [40, 80] },
        { id: 'integrations', label: 'Third-party integrations', range: [30, 100], openEnded: true },
      ],

      // Optional services (not development, so complexity does not apply).
      services: [
        { id: 'deployment',   label: 'Deployment / hosting setup', range: [20, 40] },
        { id: 'seo',          label: 'Basic SEO setup',            range: [50, 100], note: 'Goes beyond the basic SEO structure already included.' },
        { id: 'writing',      label: 'Content writing',            range: [20, 40], per: 'page' },
        { id: 'analytics',    label: 'Analytics integration',      range: [25, 50] },
        { id: 'consultation', label: 'Redesign consultation',      range: [25, 50], onlyFor: ['redesign'] },
        { id: 'maintenance',  label: 'Website maintenance',        range: [30, 60], recurring: 'month' },
      ],

      complexity: [
        { id: 'standard', label: 'Standard', pct: 0,  note: 'Clean layouts and familiar patterns.' },
        { id: 'advanced', label: 'Advanced', pct: 10, note: 'More custom layouts and interaction.' },
        { id: 'complex',  label: 'Complex',  pct: 20, note: 'Highly bespoke design and behaviour.' },
      ],

      // Never priced automatically.
      customQuote: [
        { id: 'backend',    label: 'Custom backend system' },
        { id: 'database',   label: 'Database development' },
        { id: 'auth',       label: 'User accounts / login' },
        { id: 'payments',   label: 'Complex payment gateway integration' },
        { id: 'ecommerce',  label: 'Large e-commerce system' },
        { id: 'membership', label: 'Membership platform' },
        { id: 'booking',    label: 'Complex booking system' },
        { id: 'api',        label: 'Advanced API integrations' },
      ],
    },

    /* -------------------------------------------------- Budget (informational only) */
    budgets: [
      { id: 'b-300',   label: 'Under $300' },
      { id: 'b-600',   label: '$300 – $600' },
      { id: 'b-1000',  label: '$600 – $1,000' },
      { id: 'b-2000',  label: '$1,000 – $2,000' },
      { id: 'b-2000+', label: 'Above $2,000' },
      { id: 'b-unsure', label: 'Not sure yet' },
    ],
  };
})(typeof window !== 'undefined' ? window : globalThis);
