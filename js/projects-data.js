/* ==========================================================================
   RT WebSpace — Project data (Projects page)
   --------------------------------------------------------------------------
   The exhibition and the quick view are built entirely from this list.
   To add a project, copy one entry, change its values and save: no other
   file needs to change. Leave out anything you don't have (optional fields
   are simply not shown). Every detail below comes from the live websites.

   Fields
     id               unique, lowercase, no spaces (used for page anchors)
     number           display number, e.g. "04"
     title            project name
     category         short label, e.g. "Pet Care"
     summary          one or two sentences for the exhibition stage
     description      fuller paragraph for the quick view
     projectType      e.g. "Small-business website · Single page"
     technologies     array of strings (optional)
     features         array of notable features (optional)
     image            { src, alt, width, height } — main screenshot
     additionalImages array of { src, alt, width, height } (optional)
     liveUrl          full https address of the live site (optional)
     featured         true / false
     status           short label, e.g. "Live" (optional)
   ========================================================================== */
window.RTWS_PROJECTS = Object.freeze([
  {
    id: 'mayas-pet-care',
    number: '01',
    title: "Maya's Pet Care",
    category: 'Pet Care',
    summary:
      'A warm, trust-first website for an in-home pet sitter in Frisco, Texas, shaped around each pet\u2019s routine and a simple path to booking.',
    description:
      'A single-page website for Maya\u2019s in-home pet care in Frisco, Texas. It introduces Maya, explains overnight stays, drop-in visits and dog walks, and guides families step by step from a first message to a meet & greet and a personal care plan.',
    projectType: 'Small-business website · Single page',
    technologies: ['HTML5', 'CSS3', 'JavaScript'],
    features: [
      'Services for in-home sitting, drop-in visits and dog walks',
      'Four-step journey from first contact to a personal care plan',
      'Reviews and frequently asked questions',
      'Booking request form that collects each pet\u2019s details'
    ],
    image: {
      src: 'Assets/Projects/petcare.webp',
      alt: 'Homepage of the Maya\u2019s Pet Care website at desktop size',
      width: 1080,
      height: 683
    },
    additionalImages: [],
    liveUrl: 'https://pet-care-sitter-project.netlify.app',
    featured: true,
    status: 'Live'
  },
  {
    id: 'syds-cleaning-co',
    number: '02',
    title: "Syd's Cleaning Co.",
    category: 'Cleaning Service',
    summary:
      'A calm, judgment-free website for an independent house cleaner in Portland, Oregon, leading visitors gently towards a personal quote.',
    description:
      'A single-page website for Syd\u2019s residential cleaning in Portland, Oregon. Its tone is reassuring and free of judgment: it explains one-time, recurring, deep and move-in or move-out cleaning, then invites visitors to request a flat-rate estimate made for their home.',
    projectType: 'Small-business website · Single page',
    technologies: ['HTML5', 'CSS3', 'JavaScript'],
    features: [
      'Four cleaning services, each explained in plain language',
      'An approach section on respectful, flexible, judgment-free care',
      'Reviews and frequently asked questions',
      'Quote request form with an on-page confirmation'
    ],
    image: {
      src: 'Assets/Projects/cleaningservice.webp',
      alt: 'Homepage of the Syd\u2019s Cleaning Co. website at desktop size',
      width: 1069,
      height: 606
    },
    additionalImages: [],
    liveUrl: 'https://cleaning-service-project.netlify.app',
    featured: true,
    status: 'Live'
  },
  {
    id: 'verdant',
    number: '03',
    title: 'VERDANT',
    category: 'Landscaping',
    summary:
      'An editorial website for a luxury landscape design studio: quiet typography, generous space and a curated collection of outdoor spaces.',
    description:
      'A single-page website for VERDANT, a landscape architecture and outdoor living studio. A cinematic opening leads into a curated project collection, eight design services, a five-step process from Discover to Grow, and a before-and-after transformation.',
    projectType: 'Studio website · Single page',
    technologies: ['HTML5', 'CSS3', 'JavaScript'],
    features: [
      'Curated collection of six landscape projects',
      'Index of eight services, from garden design to lighting',
      'Five-step process: Discover, Define, Design, Build, Grow',
      'Before-and-after transformation comparison',
      'Project enquiry form'
    ],
    image: {
      src: 'Assets/Projects/landscaping-project.webp',
      alt: 'Homepage of the VERDANT landscape design website at desktop size',
      width: 1067,
      height: 672
    },
    additionalImages: [],
    liveUrl: 'https://landscaping-website00.netlify.app',
    featured: true,
    status: 'Live'
  },
  {
    id: 'lumera',
    number: '04',
    title: "LUMÉRA",
    category: 'Beauty Salon',
    summary:
      'A sophisticated digital experience for a luxury spa and wellness brand, combining elegant aesthetics with interactive service discovery, appointment scheduling, and membership experiences.',
    description:
      'A custom-designed, feature-rich spa website built to deliver a seamless digital wellness experience. The platform features dynamic treatment filters, an interactive multi-step booking wizard, tiered membership plans, and thoughtfully designed interactions, all wrapped in a refined luxury aesthetic.',
    projectType: 'Small-business website · Single page',
    technologies: ['HTML5', 'CSS3', 'JavaScript'],
    features: [
      'Dynamic treatment filtering and service discovery',
      'Responsive layouts with immersive visual elements',
      'Multi-step appointment booking experience',
      'Reviews and frequently asked questions',
      'Detailed treatment and service information'
    ],
    image: {
      src: 'Assets/Projects/spaproject.webp',
      alt: 'Homepage of the LUMÉRA website at desktop size',
      width: 1600,
      height: 1000
    },
    additionalImages: [],
    liveUrl: 'https://spa-website00.netlify.app/',
    featured: true,
    status: 'Live'
  },
  {
    id: 'nexora',
    number: '05',
    title: "NEXORA",
    category: 'E-Commerce',
    summary:
      'A bold, lifestyle-driven fashion storefront designed to showcase contemporary streetwear, highlight new collections, and create a seamless online shopping experience.',
    description:
      'A custom-designed fashion e-commerce website for NEXORA Clothing Co., featuring curated product collections, category-based shopping, promotional campaigns, an interactive shopping interface, and a conversion-focused layout. Built around a bold streetwear identity with a modern, editorial-inspired aesthetic.',
    projectType: 'E-commerce website · Single page',
    technologies: ['HTML5', 'CSS3', 'JavaScript'],
    features: [
      'Product showcases with pricing and new arrivals',
      'Category-based product browsing',
      'Dedicated collections and lookbook sections',
      'Shopping cart and account interface',
      'Newsletter subscription and email capture',
      'Customer care, shipping, and returns sections',
      'Desktop and mobile layouts'
    ],
    image: {
      src: 'Assets/Projects/nexora_concept.webp',
      alt: 'Homepage of the NEXORA website at desktop size',
      width: 1600,
      height: 1000
    },
    additionalImages: [],
    liveUrl: 'https://clothingstoremockup.netlify.app/',
    featured: true,
    status: 'Live'
  },
  {
    id: 'lumina',
    number: '06',
    title: "LUMINA DENTAL",
    category: 'Medical & Healthcare',
    summary:
      'A premium digital experience for a modern dental clinic, combining advanced dental technology, personalized patient care, and an elegant visual identity to make dental visits feel more comfortable and approachable.',
    description:
      'A custom-designed dental clinic website featuring comprehensive service showcases, interactive smile transformation galleries, advanced dental technology presentations, doctor profiles, patient testimonials, and an appointment request system. Designed with a refined aesthetic and comfort-focused user experience.',
    projectType: 'Small-business website · Single page',
    technologies: ['HTML5', 'CSS3', 'JavaScript'],
    features: [
      'Comprehensive dental service showcases',
'Interactive before-and-after smile gallery',
'Dedicated dentist profiles and specialties',
'Advanced dental technology showcase',
'Multi-step patient journey presentation',
'Patient reviews and FAQ sections',
'Appointment request form with service and insurance selection',
'Emergency dental care call-to-action',
'Clinic information, opening hours, and contact details'
    ],
    image: {
      src: 'Assets/Projects/dentalproject.webp',
      alt: 'Homepage of the LUMINA DENTAL website at desktop size',
      width: 1600,
      height: 1000
    },
    additionalImages: [],
    liveUrl: 'https://dental-website00.netlify.app/',
    featured: true,
    status: 'Live'
  },
  {
    id: 'meridian',
    number: '07',
    title: "Meridian",
    category: 'Real Estate',
    summary:
      'A sophisticated real estate platform designed to bring property discovery, luxury listings, investment opportunities, and personalized property exploration together in a seamless digital experience.',
    description:
      'A custom-designed real estate platform built around modern property discovery and luxury presentation. Featuring advanced property search filters, interactive property showcases, location exploration, investment insights, agent profiles, and consultation touchpoints, the platform delivers a polished experience for buyers, renters, and investors.',
    projectType: 'Real Estate business website · one page',
    technologies: ['HTML5', 'CSS3', 'JavaScript'],
    features: [
      'Advanced property search and filtering',
'Featured property listings and showcases',
'Interactive 360° property experience',
'Property location exploration with map interface',
'Dedicated property spotlight presentations',
'Agent profiles and consultation touchpoints',
'Real estate investment insights',
'Testimonials and client-focused sections',
'Newsletter subscription interface',
'Responsive desktop and mobile layouts'
    ],
    image: {
      src: 'Assets/Projects/realestateproject.webp',
      alt: 'Homepage of the Meridian website at desktop size',
      width: 1068,
      height: 642
    },
    additionalImages: [],
    liveUrl: 'https://realestate-website00.netlify.app/',
    featured: true,
    status: 'Live'
  },
]);
