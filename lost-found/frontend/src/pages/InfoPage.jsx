import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search, ChevronDown, ChevronUp, Shield, Cpu, ClipboardList,
  CheckCircle2, ArrowLeft, Lock, Eye, Database, Mail, UserCheck
} from 'lucide-react';

const faqs = [
  {
    q: "Who can use FindIt?",
    a: "FindIt is available exclusively to members of the institution — students and staff — using a verified institutional email address ending in @university.ac.ke, @student.ac.ke, or @staff.ac.ke."
  },
  {
    q: "How does the AI matching work?",
    a: "When you submit a lost or found report, the system generates a semantic embedding of your description using a sentence-transformer model. This is compared against all existing reports using cosine similarity to find the closest candidates, which are then scored across 6 factors: text similarity, device category, time proximity, location overlap, brand/model match, and color."
  },
  {
    q: "What is a match confidence score?",
    a: "The confidence score (shown as a percentage) indicates how similar two reports are based on the AI analysis. Scores above 75% are strong matches, 55–75% are likely matches, and below 55% are weak. A security officer always makes the final decision — the score is a guide, not a verdict."
  },
  {
    q: "How do I prove a found device is mine?",
    a: "When submitting a lost report, you can set a secret ownership identifier — something only you would know, like a specific sticker, engraving, or detail about the device. When you submit a claim on a match, you'll be asked to provide this identifier. Security officers use this alongside physical verification to confirm ownership."
  },
  {
    q: "Where is my found device kept?",
    a: "Found devices reported through the system are taken into official custody by a security officer and stored in a designated secure location (recorded in the system). You can see the custody location on the found report page."
  },
  {
    q: "How long does it take to get my device back?",
    a: "Once a match is approved by a security officer and your claim is verified, you can collect the device from the custody location. The timeline depends on how quickly a match is identified and reviewed, but the system sends you an email notification as soon as a match is found."
  },
  {
    q: "What if my device isn't matched to anything?",
    a: "Your report stays active in the system. Any time a new found report is submitted, the matching engine automatically re-runs and will notify you if a match is found. You can also check the Matches page at any time."
  },
  {
    q: "Can I report an item I found even if I'm not sure what it is?",
    a: "Yes. Fill in as much detail as you can see — category, color, brand if visible, and a description. The more detail you provide, the better the matching engine performs. Even a partial description helps."
  },
  {
    q: "What happens to unclaimed devices?",
    a: "Devices that remain unclaimed after a period determined by the institution's policy are handled according to institutional guidelines. The system maintains a full custody record throughout."
  },
  {
    q: "Is my personal information visible to other users?",
    a: "No. Your contact details are never shown publicly. Other users only see that a report exists. Your information is only accessible to security officers and administrators who need it to process your case."
  },
];

const steps = [
  {
    icon: ClipboardList,
    title: "Submit a Report",
    description: "Log in with your institutional email and submit a lost or found report. Include as much detail as possible — brand, model, color, location, time, and a secret identifier only you know.",
    color: "var(--brand)",
  },
  {
    icon: Cpu,
    title: "AI Scans for Matches",
    description: "The moment your report is submitted, the matching engine generates a semantic embedding of your description and compares it against all relevant reports using a 6-factor scoring system.",
    color: "#10b981",
  },
  {
    icon: Shield,
    title: "Security Officer Reviews",
    description: "High-scoring matches are flagged for a security officer to review. The officer checks the AI score alongside physical evidence and your secret ownership identifier before making a decision.",
    color: "#f59e0b",
  },
  {
    icon: CheckCircle2,
    title: "Device Returned",
    description: "Once ownership is verified, the device is returned to you and the case is closed. You receive an email notification at each step of the process.",
    color: "#8b5cf6",
  },
];

function FAQItem({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="rounded-2xl overflow-hidden transition-all duration-200"
      style={{ border: '1px solid var(--border)', background: 'var(--bg-card)' }}
    >
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-4 text-left transition-colors"
        style={{ color: 'var(--text-heading)' }}
      >
        <span className="font-medium text-sm pr-4">{q}</span>
        {open
          ? <ChevronUp size={16} style={{ color: 'var(--brand)', flexShrink: 0 }} />
          : <ChevronDown size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />}
      </button>
      {open && (
        <div className="px-5 pb-4 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)', borderTop: '1px solid var(--border)' }}>
          <p className="pt-3">{a}</p>
        </div>
      )}
    </div>
  );
}

export default function InfoPage() {
  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-base)' }}>
      {/* Header */}
      <header className="sticky top-0 z-10 backdrop-blur-sm"
        style={{ background: 'var(--bg-base)', borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'var(--brand)' }}>
              <Search size={13} className="text-white" />
            </div>
            <span className="font-bold text-sm" style={{ color: 'var(--text-heading)', fontFamily: 'Syne, sans-serif' }}>FindIt</span>
          </div>
          <div className="flex items-center gap-3">
            <a href="#how-it-works" className="text-sm transition-colors" style={{ color: 'var(--text-secondary)' }}
              onMouseEnter={e => e.target.style.color = 'var(--text-heading)'}
              onMouseLeave={e => e.target.style.color = 'var(--text-secondary)'}>
              How it works
            </a>
            <a href="#faq" className="text-sm transition-colors" style={{ color: 'var(--text-secondary)' }}
              onMouseEnter={e => e.target.style.color = 'var(--text-heading)'}
              onMouseLeave={e => e.target.style.color = 'var(--text-secondary)'}>
              FAQ
            </a>
            <a href="#privacy" className="text-sm transition-colors" style={{ color: 'var(--text-secondary)' }}
              onMouseEnter={e => e.target.style.color = 'var(--text-heading)'}
              onMouseLeave={e => e.target.style.color = 'var(--text-secondary)'}>
              Privacy
            </a>
            <Link to="/login"
              className="text-sm font-medium px-4 py-1.5 rounded-lg text-white transition-colors"
              style={{ background: 'var(--brand)' }}>
              Sign In
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-6 py-16">

        {/* Hero */}
        <div className="text-center mb-20">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium mb-6"
            style={{ background: 'var(--brand-subtle)', color: 'var(--brand)', border: '1px solid var(--brand-border)' }}>
            <Cpu size={11} /> AI-Powered Lost & Found
          </div>
          <h1 className="text-4xl md:text-5xl font-bold mb-4 leading-tight"
            style={{ color: 'var(--text-heading)', fontFamily: 'Syne, sans-serif' }}>
            Recover lost devices<br />faster and smarter.
          </h1>
          <p className="text-lg max-w-xl mx-auto" style={{ color: 'var(--text-secondary)' }}>
            FindIt uses AI to automatically match lost and found device reports,
            helping institutions return devices to their rightful owners with
            confidence and accountability.
          </p>
        </div>

        {/* How It Works */}
        <section id="how-it-works" className="mb-20 scroll-mt-20">
          <div className="text-center mb-10">
            <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--text-heading)', fontFamily: 'Syne, sans-serif' }}>
              How It Works
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              Four steps from report to recovery
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {steps.map((step, i) => (
              <div key={i} className="rounded-2xl p-5 transition-all"
                style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: step.color + '18', border: `1px solid ${step.color}30` }}>
                    <step.icon size={18} style={{ color: step.color }} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono font-bold" style={{ color: step.color }}>0{i + 1}</span>
                      <h3 className="font-semibold text-sm" style={{ color: 'var(--text-heading)' }}>{step.title}</h3>
                    </div>
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{step.description}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Score breakdown explainer */}
          <div className="mt-6 rounded-2xl p-5" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
            <p className="font-semibold text-sm mb-3" style={{ color: 'var(--text-heading)' }}>
              How the AI scores a match
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {[
                { label: 'Text Similarity', weight: '35%', desc: 'Semantic NLP comparison of descriptions' },
                { label: 'Device Category', weight: '20%', desc: 'Must match — phone vs laptop etc.' },
                { label: 'Time Proximity', weight: '15%', desc: 'How close in time lost and found were' },
                { label: 'Location Match', weight: '15%', desc: 'Keyword overlap between locations' },
                { label: 'Brand / Model', weight: '10%', desc: 'Exact and partial brand/model matching' },
                { label: 'Color', weight: '5%', desc: 'Color description comparison' },
              ].map(f => (
                <div key={f.label} className="rounded-xl p-3"
                  style={{ background: 'var(--bg-base)', border: '1px solid var(--border)' }}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium" style={{ color: 'var(--text-heading)' }}>{f.label}</span>
                    <span className="text-xs font-mono font-bold" style={{ color: 'var(--brand)' }}>{f.weight}</span>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mb-20 scroll-mt-20">
          <div className="text-center mb-10">
            <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--text-heading)', fontFamily: 'Syne, sans-serif' }}>
              Frequently Asked Questions
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              Everything you need to know about using FindIt
            </p>
          </div>
          <div className="space-y-2">
            {faqs.map((faq, i) => <FAQItem key={i} {...faq} />)}
          </div>
        </section>

        {/* Privacy Policy */}
        <section id="privacy" className="scroll-mt-20">
          <div className="text-center mb-10">
            <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--text-heading)', fontFamily: 'Syne, sans-serif' }}>
              Privacy Policy
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              How we collect, use, and protect your information
            </p>
          </div>

          <div className="space-y-4">
            {[
              {
                icon: Database,
                title: "What we collect",
                content: "We collect your name, institutional email address, student or staff ID, phone number, and the details you provide in lost and found reports. We also collect technical data such as IP addresses for security audit logging."
              },
              {
                icon: Eye,
                title: "How we use your information",
                content: "Your information is used exclusively to operate the FindIt lost and found service — matching reports, verifying ownership, facilitating device returns, and maintaining institutional accountability records. We do not use your data for advertising or share it with third parties outside the institution."
              },
              {
                icon: Lock,
                title: "How we protect your information",
                content: "Passwords are hashed using bcrypt and never stored in plain text. Authentication uses short-lived JWT tokens. Access to your data is role-restricted — students can only see their own reports, while security officers and administrators have access only as required for their institutional responsibilities."
              },
              {
                icon: UserCheck,
                title: "Who can see your data",
                content: "Your personal contact details are never displayed publicly. Security officers can see reporter details for reports they are actively reviewing. Administrators can access all data for system management purposes. All access is logged in the audit trail."
              },
              {
                icon: Mail,
                title: "Email communications",
                content: "We send transactional emails only — account verification, match notifications, and claim updates. We do not send marketing emails. You can request that your account and associated data be deleted by contacting the system administrator."
              },
              {
                icon: Shield,
                title: "Data retention",
                content: "Report data is retained for the duration of the academic year and archived according to institutional records policy. Audit logs are retained for 12 months. You may request a copy of your personal data at any time by contacting your institution's system administrator."
              },
            ].map(({ icon: Icon, title, content }) => (
              <div key={title} className="rounded-2xl p-5"
                style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ background: 'var(--brand-subtle)', border: '1px solid var(--brand-border)' }}>
                    <Icon size={15} style={{ color: 'var(--brand)' }} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm mb-1.5" style={{ color: 'var(--text-heading)' }}>{title}</h3>
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{content}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Footer CTA */}
        <div className="mt-20 text-center py-12 rounded-2xl"
          style={{ background: 'var(--brand-subtle)', border: '1px solid var(--brand-border)' }}>
          <h3 className="text-xl font-bold mb-2" style={{ color: 'var(--text-heading)', fontFamily: 'Syne, sans-serif' }}>
            Lost something? Found something?
          </h3>
          <p className="text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>
            Sign in with your institutional email to submit a report.
          </p>
          <Link to="/login"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-medium text-white transition-colors"
            style={{ background: 'var(--brand)' }}>
            Get Started
          </Link>
        </div>

        {/* Footer */}
        <div className="mt-10 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
          <p>© {new Date().getFullYear()} FindIt — Intelligent Lost & Found System</p>
          <p className="mt-1">Built for institutional use. All data stays within your institution.</p>
        </div>
      </div>
    </div>
  );
}
