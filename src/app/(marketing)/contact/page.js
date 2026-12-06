"use client";

import EnquiryForm from "@/features/marketing/EnquiryForm";
import CampusFinder from "@/features/marketing/CampusFinder";

export default function Contact() {
  return (
    <div className="min-h-(--background) text-foreground font-(--font-sans)">
      {/* Page Header */}
      <header className="py-16 text-center">
        <h1 className="text-5xl md:text-6xl font-(--font-display) tracking-tighter text-white mb-4">
          Get In Touch
        </h1>
        <p className="text-xl text-[#8a8b8c] max-w-2xl mx-auto">
          Have questions? We're here to help. Reach out to us through any of
          the channels below or visit your nearest campus.
        </p>
      </header>

      {/* Main Content */}
      <div className="container mx-auto px-6 pb-16">
        {/* Contact Information & Map */}
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-3">
          {/* Contact Info */}
          <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-8 border border-[rgba(255,255,255,0.1)]">
            <h2 className="text-3xl font-(--font-display) text-white mb-6">Contact Information</h2>
            <div className="space-y-6">
              <div className="flex items-start space-x-4">
                <div className="w-10 h-10 bg-[#f65215]/20 rounded-lg flex items-center justify-center">
                  <span className="text-[#f65215] font-bold text-xl">📍</span>
                </div>
                <div>
                  <h3 className="font-(--font-display) text-lg mb-2 text-white">Headquarters</h3>
                  <p className="text-[#8a8b8c]">
                    123 Education Plaza<br/>
                    New Delhi 110001<br/>
                    India
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-4">
                <div className="w-10 h-10 bg-[#f65215]/20 rounded-lg flex items-center justify-center">
                  <span className="text-[#f65215] font-bold text-xl">📞</span>
                </div>
                <div>
                  <h3 className="font-(--font-display) text-lg mb-2 text-white">Phone</h3>
                  <p className="text-[#8a8b8c]">
                    +91-11-2345-6789<br/>
                    +91-11-2345-6790 (Admissions)<br/>
                    +91-11-2345-6791 (Accounts)
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-4">
                <div className="w-10 h-10 bg-[#f65215]/20 rounded-lg flex items-center justify-center">
                  <span className="text-[#f65215] font-bold text-xl">✉️</span>
                </div>
                <div>
                  <h3 className="font-(--font-display) text-lg mb-2 text-white">Email</h3>
                  <p className="text-[#8a8b8c]">
                    info@schoolsaas.edu.in<br/>
                    admissions@schoolsaas.edu.in<br/>
                    careers@schoolsaas.edu.in
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-4">
                <div className="w-10 h-10 bg-[#f65215]/20 rounded-lg flex items-center justify-center">
                  <span className="text-[#f65215] font-bold text-xl">🌐</span>
                </div>
                <div>
                  <h3 className="font-(--font-display) text-lg mb-2 text-white">Website</h3>
                  <p className="text-[#8a8b8c]">
                    www.schoolsaas.edu.in
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-4">
                <div className="w-10 h-10 bg-[#f65215]/20 rounded-lg flex items-center justify-center">
                  <span className="text-[#f65215] font-bold text-xl">🕐</span>
                </div>
                <div>
                  <h3 className="font-(--font-display) text-lg mb-2 text-white">Office Hours</h3>
                  <p className="text-[#8a8b8c]">
                    Monday - Friday: 8:00 AM - 6:00 PM<br/>
                    Saturday: 9:00 AM - 1:00 PM<br/>
                    Sunday & Public Holidays: Closed
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Contact Form */}
          <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-8 border border-[rgba(255,255,255,0.1)]">
            <h2 className="text-3xl font-(--font-display) text-white mb-6">Send Us a Message</h2>
            <EnquiryForm variant="contact" />
          </div>

          {/* Campus Locator */}
          <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-8 border border-[rgba(255,255,255,0.1)]">
            <h2 className="text-3xl font-(--font-display) text-white mb-6">Find Your Campus</h2>
            <p className="text-[#8a8b8c] mb-6">
              With one school per state, quality education is nearby. Select
              your state to see campus details.
            </p>
            <CampusFinder />
          </div>
        </div>
      </div>
    </div>
  );
}