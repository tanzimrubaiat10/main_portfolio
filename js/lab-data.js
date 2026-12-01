/* ==========================================================================
   RT WebSpace — Digital Lab experiments
   --------------------------------------------------------------------------
   The text behind every "Explore" / "Behind the idea" view and the
   Experiment Index. The visuals themselves live in lab.html.

   To add an experiment:
     1. Add its markup inside the right scene in lab.html, with a button
        data-dl-open="<id>" (and data-dl-art="<id>" on the visual if it is a
        still artwork that can be previewed).
     2. Add an entry below with the same id.

   Fields
     id          unique, matches data-dl-open / data-dl-art in lab.html
     stage       scene id: visual | interface | motion | vault | playground
     number      label shown in the index, e.g. '1.1'
     title       name of the experiment
     kind        short type label
     concept     true for imagined, unbuilt ideas (labelled as such)
     preview     true when the visual on the stage is a still that can be
                 shown again inside the detail view
     step        (optional) which step of a scene to jump to (0-based)
     panel       (optional) playground instrument to open: composer | type | mirror
     summary     what it is / what it does
     behind      the idea and the decisions behind it
     experience  (concepts) the imagined experience
     principle   the visual or interaction principle it explores
     techniques  short list of tools or techniques
   ========================================================================== */
window.RTWS_LAB = [
  /* ---------------------------------------------------- 01 Visual Playground */
  {
    id: 'v-tidelines', stage: 'visual', number: '1.1', preview: true,
    title: 'Tidelines, No. 1', kind: 'Visual study',
    summary: 'Twenty contour lines bend around a single bronze sun. Where they cross it, they invert to charcoal, like ink pressed through paper.',
    behind: 'Inspired by topographic maps and letterpress posters. The lines are built from layered waves, so the same rules can produce endless variations. You can make your own in the Interactive Playground.',
    principle: 'Contrast through inversion: one shape changes the meaning of every line it touches.',
    techniques: ['SVG', 'Generated paths', 'Clip paths']
  },
  {
    id: 'v-glyph', stage: 'visual', number: '1.2', preview: true,
    title: 'Glyph — a', kind: 'Typography study',
    summary: 'A single italic letter enlarged until it stops reading as text and starts reading as architecture.',
    behind: 'Cormorant Garamond’s italic has calligraphic details that vanish at normal sizes. Cropping it inside a tight frame turns its curves into abstract shapes, while a small solid copy keeps it readable as a letter.',
    principle: 'Scale changes meaning: the same letterform becomes image, texture or word depending on its size.',
    techniques: ['CSS typography', 'Outlined text', 'Cropping']
  },
  {
    id: 'v-dusk', stage: 'visual', number: '1.3', preview: true,
    title: 'Dusk in Five Tones', kind: 'Colour study',
    summary: 'The RT WebSpace palette laid out as a horizon: charcoal ground, bronze light, ivory sky and one thin line of sapphire.',
    behind: 'Before choosing colours for a website, I test them as a landscape. Proportion matters more than the colours themselves: a thin accent feels precious, a thick one feels loud.',
    principle: 'Proportion over palette: how much of a colour you use decides its role.',
    techniques: ['CSS gradients', 'Hard colour stops']
  },

  /* ------------------------------------------------- 02 Interface Playground */
  {
    id: 'i-orbit', stage: 'interface', number: '2.1', step: 0,
    title: 'Orbit Navigation', kind: 'Interface experiment',
    summary: 'A navigation dial. Choosing a destination rotates the whole ring, so the current page always sits at the top.',
    behind: 'Ordinary menus rarely show where you are. Here, position itself is the “you are here” marker, and the rotation shows how far you travelled. It works with clicks, taps and the arrow keys.',
    principle: 'Spatial memory: people remember where something is more easily than what it is called.',
    techniques: ['CSS transforms', 'Keyboard support', 'ARIA states']
  },
  {
    id: 'i-hold', stage: 'interface', number: '2.2', step: 1,
    title: 'Hold to Confirm', kind: 'Micro-interaction',
    summary: 'A button that asks for a moment of commitment: press and hold until it fills, let go early to cancel.',
    behind: 'Confirmation pop-ups interrupt, and undo buttons only appear after the fact. A hold gesture builds the confirmation into the action itself, which suits deliberate actions such as sending or deleting. Keyboard users can hold Space or Enter.',
    principle: 'Friction as feedback: a small, visible effort prevents accidental actions.',
    techniques: ['Pointer events', 'CSS transitions', 'Keyboard support']
  },
  {
    id: 'i-morph', stage: 'interface', number: '2.3', step: 2,
    title: 'Layout Morph', kind: 'Responsive study',
    summary: 'One set of content blocks rearranging between wide, medium and narrow layouts, with the movement left visible.',
    behind: 'Responsive design is usually invisible: the page simply snaps into place. Animating the change makes the decisions visible: what moves first, what stacks, and what keeps priority on a small screen.',
    principle: 'Content hierarchy: the order of importance should survive every screen size.',
    techniques: ['CSS custom properties', 'Transitions', 'Responsive layout']
  },

  /* ---------------------------------------------------------- 03 Motion Lab */
  {
    id: 'm-easing', stage: 'motion', number: '3.1', step: 0, preview: true,
    title: 'Easing Specimens', kind: 'Motion study',
    summary: 'Three dots travel the same distance in the same time. Only their easing differs, and each one feels like a different personality.',
    behind: 'Easing is an interface’s tone of voice. Linear feels mechanical, ease-out feels confident and calm, and a slight overshoot feels playful. RT WebSpace uses ease-out almost everywhere.',
    principle: 'Timing communicates character, not just speed.',
    techniques: ['CSS animation', 'cubic-bezier()']
  },
  {
    id: 'm-drawn', stage: 'motion', number: '3.2', step: 1,
    title: 'Scroll-Drawn Line', kind: 'Scroll study',
    summary: 'A line drawn by your scroll rather than a timer. Scroll back and it retreats.',
    behind: 'Tying an animation to scroll position hands the timeline to the visitor. They control the pace, so the motion never feels like it is waiting for them or rushing them. This whole page works the same way.',
    principle: 'Visitor-controlled time: motion that follows you feels like exploring rather than watching.',
    techniques: ['SVG strokes', 'Scroll progress', 'CSS variables']
  },
  {
    id: 'm-ripple', stage: 'motion', number: '3.3', step: 2,
    title: 'Ripple Grid', kind: 'Interaction study',
    summary: 'Tap anywhere on the grid and a wave spreads outward from that point, cell by cell.',
    behind: 'Each cell waits a little longer the further it is from your tap. Nothing runs in a loop. Each cell simply gets a calculated delay, which keeps the effect light on phones.',
    principle: 'Stagger and causality: a delay that grows with distance makes motion feel physically caused.',
    techniques: ['CSS animation', 'Calculated delays', 'Pointer events']
  },

  /* ------------------------------------------------------- 04 Concept Vault */
  {
    id: 'c-quiet', stage: 'vault', number: 'C—01', step: 0, concept: true,
    title: 'Quiet Mode', kind: 'Speculative concept',
    summary: 'A browser setting that turns any busy website into calm, readable typography whenever you need to focus.',
    behind: 'Many websites compete for attention with banners, pop-ups and sidebars. Quiet Mode imagines the opposite: one switch and the page keeps only what you came for, which is the words, the images that matter and a single way back.',
    experience: 'You open a crowded page, flip one switch, and everything except the article gently dissolves.',
    principle: 'Subtraction as a feature.',
    techniques: ['Concept', 'Reading experience', 'Focus design']
  },
  {
    id: 'c-brand', stage: 'vault', number: 'C—02', step: 1, concept: true,
    title: 'Living Brand Book', kind: 'Speculative concept',
    summary: 'Brand guidelines published as a living website, where the palette and type quietly shift with the time of day.',
    behind: 'Brand books are usually frozen PDFs. This concept treats a brand like a person who dresses differently in the morning and the evening. It stays recognisable, but responds to its context. The preview follows your local time.',
    experience: 'A designer opens the brand book at night and sees the evening palette, with notes on where it should be used.',
    principle: 'Consistency is not sameness.',
    techniques: ['Concept', 'Design systems', 'Time-aware design']
  },
  {
    id: 'c-atlas', stage: 'vault', number: 'C—03', step: 2, concept: true,
    title: 'Memory Atlas', kind: 'Speculative concept',
    summary: 'A personal map where places hold voice notes, photos and writing instead of ratings and reviews.',
    behind: 'Maps are excellent at telling us what is near, and poor at telling us what a place means. Memory Atlas imagines a map of meaning: private, slow and personal. The notes in the preview are only samples.',
    experience: 'Walking past an old café, your phone quietly shows the note you left there years ago.',
    principle: 'Place as a story, not a listing.',
    techniques: ['Concept', 'Maps', 'Personal archives']
  },
  {
    id: 'c-jarvis', stage: 'vault', number: 'C—04', step: 3, concept: true,
    title: 'Personal AI Companion (JARVIS)', kind: 'Speculative concept',
    summary: 'A voice-first personal desktop companion designed to manage daily workflows, automate repetitive tasks, and respond with calm, contextual awareness.',
    behind: 'Inspired by conversational cinema interfaces—built as an architectural blueprint first so every command, memory trigger, and safety boundary is clear before writing the Python core.',
    experience: 'You speak a single intent—“prepare today’s client brief”—and JARVIS gathers context, drafts the structure, and waits for your confirmation.',
    principle: 'Ambient intelligence: helpful when summoned, invisible when you need quiet focus.',
    techniques: ['Concept', 'Python architecture', 'Voice & automation']
  },

  /* ---------------------------------------------- 05 Interactive Playground */
  {
    id: 'p-composer', stage: 'playground', number: '5.1', panel: 'composer',
    title: 'Composer', kind: 'Try it',
    summary: 'Shape your own Tideline: choose how many lines, how strong the waves are, and the size and colour of the sun.',
    behind: 'This uses the same rules as Tidelines, No. 1, with the settings handed to you. Every result is made from a handful of numbers, and Shuffle picks a new random starting point.',
    principle: 'Generative design: one set of rules can produce endless related variations.',
    techniques: ['SVG', 'Range controls', 'Seeded randomness']
  },
  {
    id: 'p-type', stage: 'playground', number: '5.2', panel: 'type',
    title: 'Type Field', kind: 'Try it',
    summary: 'Type a word, then move across it. The letters nearest your pointer grow heavier and lift, like a magnifying glass made of weight.',
    behind: 'Cormorant Garamond is a variable font, so its weight can change smoothly instead of jumping between regular and bold. Without a mouse, drag across the word or use the Focus slider.',
    principle: 'Variable typography: one font file, a continuous range of expression.',
    techniques: ['Variable fonts', 'Pointer events']
  },
  {
    id: 'p-mirror', stage: 'playground', number: '5.3', panel: 'mirror',
    title: 'Mirror Sketch', kind: 'Try it',
    summary: 'Draw on the pad and every stroke is mirrored around the centre, turning quick scribbles into symmetrical patterns.',
    behind: 'Symmetry makes almost any gesture look intentional. The pad only draws while you move, so it uses no power when you stop. Change the symmetry and your drawing is redrawn with the new number of mirrors.',
    principle: 'Symmetry and repetition turn randomness into order.',
    techniques: ['Canvas 2D', 'Pointer events', 'Rotational symmetry']
  }
];
