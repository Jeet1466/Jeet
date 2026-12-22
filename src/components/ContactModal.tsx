import React, { useState } from 'react';
import { useApp } from '../data/store';
import { X, Send, CheckCircle2 } from 'lucide-react';

export const ContactModal: React.FC = () => {
  const { isContactOpen, setIsContactOpen, addContact } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!isContactOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !message.trim()) return;
    
    // Save contact message to database
    addContact({
      name: name.trim() || 'Anonymous Inquirer',
      email: email.trim(),
      message: message.trim()
    });

    setSubmitted(true);
    setTimeout(() => {
      setSubmitted(false);
      setIsContactOpen(false);
      setName('');
      setEmail('');
      setMessage('');
    }, 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#121414]/50 dark:bg-black/80 animate-in fade-in duration-150">
      <div className="max-w-lg w-full max-h-[92dvh] overflow-y-auto rounded-sm border border-[#121414]/20 dark:border-[#dfff00]/35 bg-[#F9FBE5] dark:bg-[#101213] shadow-[0_20px_50px_rgba(18,20,20,0.22)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.85)] relative transition-colors">
        {/* Header matching chatbox */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 flex justify-between items-center border-b border-[#121414]/12 dark:border-white/10 bg-[#eef1d2] dark:bg-[#151819] sticky top-0 z-10">
          <div>
            <h3 className="font-display text-[20px] sm:text-[24px] text-[#121414] dark:text-white font-bold uppercase tracking-tight">
              Get in Touch
            </h3>
            <p className="text-xs text-[#454a4a] dark:text-[#a0a5a5] font-mono mt-0.5">
              Send a direct message to Jeet Patel
            </p>
          </div>
          <button
            onClick={() => setIsContactOpen(false)}
            className="p-1.5 rounded-xs text-[#454a4a] hover:text-[#00A8BA] hover:bg-[#121414]/8 dark:text-neutral-400 dark:hover:text-[#dfff00] dark:hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close contact dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-8">
          {submitted ? (
            <div className="py-10 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-[#00A8BA] dark:text-[#dfff00] mx-auto animate-bounce" />
              <h4 className="font-display text-[20px] text-[#121414] dark:text-white font-bold uppercase">
                Message Sent!
              </h4>
              <p className="text-sm text-[#454a4a] dark:text-[#c6c9ab] font-mono max-w-xs mx-auto">
                Thank you for reaching out. I'll get back to you shortly.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-mono text-[#2F3535] dark:text-white/70 block mb-1.5 font-medium">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Jeet Patel"
                  className="w-full bg-white dark:bg-[#1b1e20] border border-[#121414]/20 dark:border-white/15 focus:border-[#00A8BA] dark:focus:border-[#dfff00]/60 text-[#121414] dark:text-white placeholder:text-[#666b6b] dark:placeholder:text-neutral-500 text-sm px-3.5 py-2.5 rounded-xs outline-none transition-colors"
                />
              </div>

              <div>
                <label className="text-xs font-mono text-[#2F3535] dark:text-white/70 block mb-1.5 font-medium">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="your.email@example.com"
                  className="w-full bg-white dark:bg-[#1b1e20] border border-[#121414]/20 dark:border-white/15 focus:border-[#00A8BA] dark:focus:border-[#dfff00]/60 text-[#121414] dark:text-white placeholder:text-[#666b6b] dark:placeholder:text-neutral-500 text-sm px-3.5 py-2.5 rounded-xs outline-none transition-colors"
                />
              </div>

              <div>
                <label className="text-xs font-mono text-[#2F3535] dark:text-white/70 block mb-1.5 font-medium">
                  Message
                </label>
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  placeholder="Write your message here..."
                  className="w-full bg-white dark:bg-[#1b1e20] border border-[#121414]/20 dark:border-white/15 focus:border-[#00A8BA] dark:focus:border-[#dfff00]/60 text-[#121414] dark:text-white placeholder:text-[#666b6b] dark:placeholder:text-neutral-500 text-sm px-3.5 py-2.5 rounded-xs outline-none transition-colors resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="bg-[#dfff00] text-[#121414] border border-[#121414]/25 dark:border-transparent font-technical text-[12px] font-bold uppercase tracking-wider py-3 px-7 rounded-xs hover:bg-[#ccee00] active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <span>Send Message</span>
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
