/**
 * Deterministic rule-based fallback analyzer.
 * Used when the configured AI provider is unavailable, unconfigured, rate-limited,
 * or returns invalid output. Always labeled clearly as analysisSource: "fallback".
 */

const VAGUE_EXPRESSIONS = [
  {
    pattern: /\bmodern\b/i,
    word: 'modern',
    severity: 'high',
    whyUnclear: '"Modern" is subjective and can mean minimalist, bold/editorial, dark-mode, glassmorphism, or motion-heavy.',
    suggestedQuestion: 'What does "modern" look like to you? Please share 2–3 reference websites whose style you like.',
  },
  {
    pattern: /\bsimple\b/i,
    word: 'simple',
    severity: 'high',
    whyUnclear: '"Simple" could mean a 1-page brochure site or a multi-page app with fewer visual elements.',
    suggestedQuestion: 'By "simple", do you mean a minimal number of pages/features, or a clean visual layout?',
  },
  {
    pattern: /\buser[- ]friendly\b/i,
    word: 'user-friendly',
    severity: 'medium',
    whyUnclear: 'Every product aims to be user-friendly, so this does not define specific UX or accessibility requirements.',
    suggestedQuestion: 'Who are your main users, and are there any specific actions or devices (mobile/desktop) that must feel effortless?',
  },
  {
    pattern: /\bfast\b/i,
    word: 'fast',
    severity: 'high',
    whyUnclear: '"Fast" can refer to fast delivery timeline or fast page-loading performance.',
    suggestedQuestion: 'When you say "fast", do you mean a quick launch deadline, fast page load speed, or both?',
  },
  {
    pattern: /\bquickly\b/i,
    word: 'quickly',
    severity: 'high',
    whyUnclear: 'No concrete target launch date or delivery timeframe is specified.',
    suggestedQuestion: 'What is your exact target launch date or deadline for the first version?',
  },
  {
    pattern: /\battractive\b/i,
    word: 'attractive',
    severity: 'medium',
    whyUnclear: 'Visual attractiveness varies widely by brand identity, audience, and industry.',
    suggestedQuestion: 'Do you have brand colors, a logo, or example sites that capture the look you find attractive?',
  },
  {
    pattern: /\bprofessional\b/i,
    word: 'professional',
    severity: 'medium',
    whyUnclear: '"Professional" varies across industries (e.g., corporate finance vs. creative studio vs. healthcare).',
    suggestedQuestion: 'What tone and brand style best represent your business (e.g., corporate, friendly, luxury, bold)?',
  },
  {
    pattern: /\bASAP\b/i,
    word: 'ASAP',
    severity: 'high',
    whyUnclear: '"ASAP" does not provide a realistic date, milestone schedule, or whether a phased MVP is acceptable.',
    suggestedQuestion: 'What is the earliest real deadline you are aiming for, and is there a specific event driving that date?',
  },
  {
    pattern: /\beasy to use\b/i,
    word: 'easy to use',
    severity: 'medium',
    whyUnclear: 'Does not specify which workflows, user roles, or admin tasks need to be simplified.',
    suggestedQuestion: 'Which specific tasks should users or admins be able to complete easily (e.g., booking, editing text, checkout)?',
  },
  {
    pattern: /\bclean\b/i,
    word: 'clean',
    severity: 'low',
    whyUnclear: '"Clean" gives a general visual hint but no concrete layout, colour, or typography direction.',
    suggestedQuestion: 'Do you prefer generous whitespace with minimal text, or more detailed sections and visuals?',
  },
  {
    pattern: /\bnice\b/i,
    word: 'nice',
    severity: 'medium',
    whyUnclear: '"Nice" is too generic to guide design decisions or estimate effort.',
    suggestedQuestion: 'Can you share 1–2 examples of designs you consider "nice" and what you like about them?',
  },
  {
    pattern: /\bsoon\b/i,
    word: 'soon',
    severity: 'high',
    whyUnclear: 'No concrete timeframe is defined—could mean days, weeks, or months.',
    suggestedQuestion: 'Could you share a specific target date or number of weeks for delivery?',
  },
  {
    pattern: /\baffordable\b|\bcheap\b|\blow cost\b|\bbudget[- ]friendly\b/i,
    word: 'affordable / low cost',
    severity: 'high',
    whyUnclear: 'Cost expectations are relative and do not state an actual budget range.',
    suggestedQuestion: 'What estimated budget range have you allocated for this project?',
  },
  {
    pattern: /\bscalable\b/i,
    word: 'scalable',
    severity: 'medium',
    whyUnclear: 'Does not specify expected traffic volume, user count, or future feature roadmap.',
    suggestedQuestion: 'Roughly how many users or visits do you expect in the first 6–12 months?',
  },
  {
    pattern: /\bbasic\b/i,
    word: 'basic',
    severity: 'medium',
    whyUnclear: '"Basic" means different scopes to different clients (e.g., static info vs. contact form + CMS).',
    suggestedQuestion: 'What is the minimum set of features required for launch?',
  },
];

const DELIVERABLE_PATTERNS = [
  { regex: /\bwebsite\b|\bweb site\b|\bsite\b/i, label: 'Website', category: 'pages_features' },
  { regex: /\blanding page\b/i, label: 'Landing page', category: 'pages_features' },
  { regex: /\bweb app\b|\bweb application\b|\bdashboard\b/i, label: 'Web application', category: 'pages_features' },
  { regex: /\bmobile app\b|\bios\b|\bandroid\b|\bapp\b/i, label: 'Mobile / software app', category: 'pages_features' },
  { regex: /\be-?commerce\b|\bonline store\b|\bshop\b/i, label: 'E-commerce / online store', category: 'pages_features' },
  { regex: /\bportfolio\b/i, label: 'Portfolio site', category: 'pages_features' },
  { regex: /\bblog\b/i, label: 'Blog / content section', category: 'pages_features' },
  { regex: /\bbooking\b|\bappointment\b|\breservation\b/i, label: 'Booking / appointment feature', category: 'pages_features' },
  { regex: /\bpayment\b|\bstripe\b|\brazorpay\b|\bcheckout\b/i, label: 'Payment / checkout integration', category: 'technical' },
  { regex: /\blogin\b|\bsign ?up\b|\bauth\b|\baccount\b/i, label: 'User authentication / accounts', category: 'pages_features' },
  { regex: /\badmin panel\b|\bcms\b|\bdashboard\b/i, label: 'Admin panel / CMS', category: 'pages_features' },
  { regex: /\bcontact form\b|\binquiry form\b|\bform\b/i, label: 'Contact / inquiry form', category: 'pages_features' },
  { regex: /\bseo\b/i, label: 'SEO considerations', category: 'technical' },
  { regex: /\bmobile[- ]responsive\b|\bresponsive\b/i, label: 'Responsive layout across devices', category: 'design' },
  { regex: /\bwhatsapp\b|\bchat\b|\bchatbot\b/i, label: 'Chat / WhatsApp integration', category: 'technical' },
];

function extractSentenceContaining(text, matchIndex, matchLength) {
  const start = Math.max(
    text.lastIndexOf('.', matchIndex - 1) + 1,
    text.lastIndexOf('\n', matchIndex - 1) + 1,
    text.lastIndexOf('!', matchIndex - 1) + 1,
    text.lastIndexOf('?', matchIndex - 1) + 1,
    0
  );
  const candidates = [
    text.indexOf('.', matchIndex + matchLength),
    text.indexOf('\n', matchIndex + matchLength),
    text.indexOf('!', matchIndex + matchLength),
    text.indexOf('?', matchIndex + matchLength),
  ].filter((i) => i !== -1);
  const end = candidates.length ? Math.min(...candidates) + 1 : text.length;
  return text.slice(start, end).trim().slice(0, 200);
}

function buildSuggestedTitle(rawInput, confirmedDeliverables) {
  if (confirmedDeliverables.length > 0) {
    const first = confirmedDeliverables[0].label;
    if (/\bbusiness\b/i.test(rawInput)) return `Business ${first} Request`;
    if (/\bclinic\b|\bdental\b|\bdoctor\b/i.test(rawInput)) return `Clinic ${first} Request`;
    if (/\brestaurant\b|\bcafe\b|\bbakery\b/i.test(rawInput)) return `Food & Hospitality ${first}`;
    if (/\bstartup\b/i.test(rawInput)) return `Startup ${first} Request`;
    return `${first} Brief`;
  }
  const snippet = rawInput.trim().replace(/\s+/g, ' ').slice(0, 48);
  return snippet.length < rawInput.trim().length ? `${snippet}...` : snippet || 'Untitled Client Brief';
}

export function runFallbackAnalysis(rawInput) {
  const text = rawInput.trim();
  const confirmedRequirements = [];
  const unclearRequirements = [];
  const missingRequirements = [];
  const vagueWords = [];
  const seenDeliverables = new Set();

  // 1. Extract explicit deliverables / features mentioned in input
  const matchedDeliverables = [];
  for (const item of DELIVERABLE_PATTERNS) {
    const match = item.regex.exec(text);
    if (match && !seenDeliverables.has(item.label)) {
      seenDeliverables.add(item.label);
      const phrase = extractSentenceContaining(text, match.index, match[0].length);
      matchedDeliverables.push(item);
      confirmedRequirements.push({
        text: `Client requested: ${item.label}`,
        category: item.category,
        sourcePhrase: phrase || match[0],
        reason: `Explicitly mentioned "${match[0]}" in the client message.`,
      });
    }
  }

  // 2. Check explicit timeline / budget / page count / audience / content signals
  const dateMatch = text.match(
    /\b(\d{1,2}\s*(?:days?|weeks?|months?)|by\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?))\b/i
  );
  if (dateMatch) {
    confirmedRequirements.push({
      text: `Timeline reference stated: ${dateMatch[0]}`,
      category: 'timeline',
      sourcePhrase: extractSentenceContaining(text, dateMatch.index, dateMatch[0].length),
      reason: 'A specific timeframe or date reference was provided.',
    });
  }

  const budgetMatch = text.match(
    /(\$|₹|€|£|usd|inr|eur|gbp)\s*[\d,]+(?:\s*-\s*[\d,]+)?(?:\s*k)?|\b\d[\d,]*\s*(?:usd|inr|dollars?|rupees?|k)\b/i
  );
  if (budgetMatch) {
    confirmedRequirements.push({
      text: `Budget figure mentioned: ${budgetMatch[0]}`,
      category: 'budget',
      sourcePhrase: extractSentenceContaining(text, budgetMatch.index, budgetMatch[0].length),
      reason: 'An explicit monetary figure was stated.',
    });
  }

  const pageCountMatch = text.match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+pages?\b/i);
  if (pageCountMatch) {
    confirmedRequirements.push({
      text: `Requested page count: ${pageCountMatch[0]}`,
      category: 'pages_features',
      sourcePhrase: extractSentenceContaining(text, pageCountMatch.index, pageCountMatch[0].length),
      reason: 'Client explicitly mentioned the number of pages.',
    });
  }

  const audienceMatch = text.match(/\bfor\s+(my|our)\s+([a-z][a-z\s]{2,35}?)(?=[.,!?\n]|quickly|asap|soon|with|and|that|$)/i);
  if (audienceMatch) {
    const phrase = audienceMatch[0].trim();
    const isGenericBusiness = /\b(business|company|startup|brand)\b/i.test(phrase);
    if (isGenericBusiness) {
      unclearRequirements.push({
        text: `Business/project context is generic ("${phrase}") — industry, offerings, and target customers are unspecified.`,
        category: 'purpose',
        sourcePhrase: phrase,
        reason: 'Knowing the type of business and audience directly affects structure, features, and design.',
      });
    } else {
      confirmedRequirements.push({
        text: `Context stated: ${phrase}`,
        category: 'purpose',
        sourcePhrase: phrase,
        reason: 'Client mentioned who/what the project is for.',
      });
    }
  }

  const contentMatch = text.match(/\b(we have|i have|i will provide|we will provide|need copy|need content|have logo|have photos|have images)\b/i);
  if (contentMatch) {
    confirmedRequirements.push({
      text: `Content availability mentioned: "${contentMatch[0]}"`,
      category: 'content',
      sourcePhrase: extractSentenceContaining(text, contentMatch.index, contentMatch[0].length),
      reason: 'Client noted partial details about content or brand assets.',
    });
  }

  const designRefMatch = text.match(/(https?:\/\/\S+|\blike\s+[a-z0-9-]+\.com\b|\bbrand colors?\b|\bcolor scheme\b|\bminimalist\b|\bdark mode\b)/i);
  if (designRefMatch) {
    confirmedRequirements.push({
      text: `Design cue mentioned: "${designRefMatch[0]}"`,
      category: 'design',
      sourcePhrase: extractSentenceContaining(text, designRefMatch.index, designRefMatch[0].length),
      reason: 'Client gave a concrete design preference or reference.',
    });
  }

  const deliverableDetailMatch = text.match(/\b(host|hosting|domain|deploy|deployment|source code|figma|maintenance|handover)\b/i);
  if (deliverableDetailMatch) {
    confirmedRequirements.push({
      text: `Delivery/hosting mention: "${deliverableDetailMatch[0]}"`,
      category: 'deliverables',
      sourcePhrase: extractSentenceContaining(text, deliverableDetailMatch.index, deliverableDetailMatch[0].length),
      reason: 'Client referenced a delivery, hosting, or handover item.',
    });
  }

  // 3. Detect vague expressions and add corresponding unclear requirements
  for (const expr of VAGUE_EXPRESSIONS) {
    const match = expr.pattern.exec(text);
    if (match) {
      const sourcePhrase = extractSentenceContaining(text, match.index, match[0].length);
      vagueWords.push({
        word: match[0],
        sourcePhrase,
        whyUnclear: expr.whyUnclear,
        suggestedQuestion: expr.suggestedQuestion,
        severity: expr.severity,
      });

      const category =
        /quickly|fast|asap|soon/i.test(match[0])
          ? 'timeline'
          : /affordable|cheap|low cost|budget/i.test(match[0])
            ? 'budget'
            : /modern|attractive|professional|clean|nice/i.test(match[0])
              ? 'design'
              : /simple|basic|easy|user/i.test(match[0])
                ? 'pages_features'
                : 'general';

      unclearRequirements.push({
        text: `Ambiguous requirement using "${match[0]}"`,
        category,
        sourcePhrase,
        reason: expr.whyUnclear,
      });
    }
  }

  // Ensure at least one confirmed item if client wrote something descriptive
  if (confirmedRequirements.length === 0 && text.length > 0) {
    confirmedRequirements.push({
      text: 'Client submitted an initial project request message (specific scope not yet defined).',
      category: 'general',
      sourcePhrase: text.slice(0, 120),
      reason: 'Raw message received, though concrete specifications were not detected by rule-based checks.',
    });
  }

  // 4. Identify missing dimensions strictly
  const hasPurpose = confirmedRequirements.some((r) => r.category === 'purpose') && !audienceMatch;
  const hasAudience = /\b(customers?|users?|clients?|students?|patients?|b2b|b2c|audience|shoppers?|parents?|businesses)\b/i.test(text);
  const hasSpecificPages = Boolean(pageCountMatch) || /\b(home|about|services|pricing|contact|faq|product|checkout)\b/i.test(text);
  const hasClearDesign = Boolean(designRefMatch);
  const hasContent = Boolean(contentMatch);
  const hasBudget = Boolean(budgetMatch);
  const hasTimeline = Boolean(dateMatch);
  const hasDeliverables = Boolean(deliverableDetailMatch);

  if (!hasPurpose) {
    missingRequirements.push({
      text: 'Project purpose & primary business goal are not clearly defined.',
      category: 'purpose',
      sourcePhrase: '',
      reason: 'Without a clear goal (leads, sales, bookings, information), page structure and CTAs cannot be finalized.',
    });
  }
  if (!hasAudience) {
    missingRequirements.push({
      text: 'Target audience is not specified.',
      category: 'audience',
      sourcePhrase: '',
      reason: 'Messaging, layout, accessibility, and device priority depend on who will use the product.',
    });
  }
  if (!hasSpecificPages) {
    missingRequirements.push({
      text: 'Exact pages, sections, and required features are missing.',
      category: 'pages_features',
      sourcePhrase: '',
      reason: 'Scope cannot be accurately estimated without listing required pages and core functionality.',
    });
  }
  if (!hasClearDesign) {
    missingRequirements.push({
      text: 'Design style, brand guidelines, colours, and reference sites are missing.',
      category: 'design',
      sourcePhrase: '',
      reason: 'Prevents subjective redesign rounds after development starts.',
    });
  }
  if (!hasContent) {
    missingRequirements.push({
      text: 'Content ownership (text copy, images, logo, videos) is not confirmed.',
      category: 'content',
      sourcePhrase: '',
      reason: 'Missing content is one of the most common causes of project delays.',
    });
  }
  if (!hasBudget) {
    missingRequirements.push({
      text: 'Budget range is not provided.',
      category: 'budget',
      sourcePhrase: '',
      reason: 'Helps match technical complexity and timeline to a realistic scope.',
    });
  }
  if (!hasTimeline) {
    missingRequirements.push({
      text: 'Expected delivery date / concrete deadline is missing.',
      category: 'timeline',
      sourcePhrase: '',
      reason: 'A firm date determines resource planning and whether a phased MVP is needed.',
    });
  }
  if (!hasDeliverables) {
    missingRequirements.push({
      text: 'Final deliverables, hosting, domain setup, and post-launch support are not defined.',
      category: 'deliverables',
      sourcePhrase: '',
      reason: 'Clarifies exact handover expectations (code, deployment, training, maintenance).',
    });
  }

  // 5. Build natural, prioritized clarification questions
  const clarificationQuestions = [];
  const addedQ = new Set();
  const pushQ = (question, category, priority, reason, relatedPhrase = '') => {
    const key = question.toLowerCase();
    if (addedQ.has(key)) return;
    addedQ.add(key);
    clarificationQuestions.push({ question, category, priority, reason, relatedPhrase });
  };

  if (!hasPurpose) {
    pushQ(
      'What type of business is this for, and what is the main goal of the project (e.g., generate inquiries, sell products, share information, accept bookings)?',
      'purpose',
      'high',
      'Establishes core direction and success criteria.',
      audienceMatch ? audienceMatch[0] : ''
    );
  }
  if (!hasSpecificPages) {
    pushQ(
      'Which pages and key features should be included in the first version (e.g., Home, About, Services, Contact form, Booking, Payments)?',
      'pages_features',
      'high',
      'Defines concrete build scope for estimation.',
      matchedDeliverables[0]?.label || ''
    );
  }
  if (!hasClearDesign) {
    const designVague = vagueWords.find((v) => /modern|attractive|professional|clean|nice/i.test(v.word));
    pushQ(
      designVague
        ? designVague.suggestedQuestion
        : 'What design style do you prefer, and can you share 2–3 reference websites you like?',
      'design',
      'medium',
      'Replaces subjective style words with concrete visual benchmarks.',
      designVague?.word || ''
    );
  }
  if (!hasTimeline) {
    const timeVague = vagueWords.find((v) => /quickly|fast|asap|soon/i.test(v.word));
    pushQ(
      timeVague
        ? `You mentioned "${timeVague.word}" — what is your expected launch date or target deadline?`
        : 'What is your expected delivery date or timeline for launch?',
      'timeline',
      'high',
      'Turns urgency into a measurable schedule.',
      timeVague?.word || ''
    );
  }
  if (!hasContent) {
    pushQ(
      'Will you provide the text content, logo, brand colors, and images, or should we help prepare them?',
      'content',
      'high',
      'Prevents launch delays caused by missing copy or assets.'
    );
  }
  if (!hasAudience) {
    pushQ(
      'Who is your target audience (for example, local customers, corporate buyers, mobile-first shoppers)?',
      'audience',
      'medium',
      'Guides UX layout, tone, and responsiveness priorities.'
    );
  }
  if (!hasBudget) {
    pushQ(
      'What estimated budget range do you have in mind for this project?',
      'budget',
      'high',
      'Ensures proposed scope matches investment expectations.'
    );
  }
  if (!hasDeliverables) {
    pushQ(
      'Do you already have a domain and hosting, and what deliverables do you expect at handover (e.g., deployed site, source code, admin training, ongoing support)?',
      'deliverables',
      'medium',
      'Prevents ambiguity at project handover.'
    );
  }

  // 6. Construct strictly non-hallucinating project brief
  const primaryThing = matchedDeliverables.map((d) => d.label).join(', ');
  const projectOverview = primaryThing
    ? `Client requested: ${primaryThing}. Key scope details, design direction, content ownership, budget, and timeline are not yet confirmed and require clarification.`
    : 'Client submitted an initial project request. Specific deliverables, goals, scope, budget, and timeline remain to be confirmed.';

  const suggestedTitle = buildSuggestedTitle(text, matchedDeliverables);

  const projectBrief = {
    projectOverview,
    projectObjectives: hasPurpose
      ? confirmedRequirements.filter((r) => r.category === 'purpose').map((r) => r.text)
      : ['To be confirmed'],
    targetAudience: hasAudience ? 'Mentioned in request — details to be confirmed' : 'To be confirmed',
    confirmedRequirements: confirmedRequirements.map((r) => r.text),
    unclearRequirements: unclearRequirements.map((r) =>
      r.sourcePhrase ? `${r.text} (Source: "${r.sourcePhrase}")` : r.text
    ),
    missingRequirements: missingRequirements.map((r) => r.text),
    functionalRequirements:
      matchedDeliverables.length > 0
        ? [
            ...matchedDeliverables.map((d) => `${d.label} (detailed functionality to be confirmed)`),
          ]
        : ['To be confirmed'],
    designRequirements: hasClearDesign
      ? confirmedRequirements.filter((r) => r.category === 'design').map((r) => r.text)
      : ['To be confirmed'],
    contentRequirements: hasContent
      ? confirmedRequirements
          .filter((r) => r.category === 'content')
          .map((r) => r.text)
          .join('; ')
      : 'To be confirmed',
    budget: budgetMatch ? `${budgetMatch[0]} (exact scope alignment to be confirmed)` : 'To be confirmed',
    timeline: dateMatch ? `${dateMatch[0]} (exact milestones to be confirmed)` : 'To be confirmed',
    deliverables:
      hasDeliverables
        ? confirmedRequirements.filter((r) => r.category === 'deliverables').map((r) => r.text)
        : ['To be confirmed'],
    questionsRequiringConfirmation: clarificationQuestions.map((q) => q.question),
  };

  return {
    suggestedTitle,
    confirmedRequirements,
    unclearRequirements,
    missingRequirements,
    vagueWords,
    clarificationQuestions,
    projectBrief,
  };
}
