import type { PropsWithChildren } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { EcoBackdrop } from '../components/ui/EcoBackdrop'

export const ActivityLayout = ({ title, subtitle, children }: PropsWithChildren<{ title: string; subtitle: string }>) => {
  return (
    <div className="relative min-h-screen px-4 py-8">
      <EcoBackdrop />

      <section className="relative z-10 mx-auto max-w-5xl space-y-6 rounded-3xl border border-[#1F7A38]/30 bg-[#FFFEF8] p-8 shadow-[0_0_30px_rgba(31,122,56,0.12)]">
        <header className="relative space-y-2">
          <div className="relative flex min-h-11 flex-wrap items-center justify-center gap-3 px-12">
            <Link to="/" className="absolute left-0 flex-shrink-0 transition-opacity hover:opacity-80">
              <img
                src="/pics/arrow-back.png"
                alt="Back to activity list"
                className="h-8 w-8"
              />
            </Link>
            <h1 className="font-display text-3xl text-[#1B3324]">{title}</h1>
          </div>
          <p className="text-center text-[#3F5A48]">{subtitle}</p>
        </header>

        <motion.div layout className="space-y-4">
          {children}
        </motion.div>
      </section>
    </div>
  )
}
