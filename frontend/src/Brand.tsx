import { Dna } from 'lucide-react'
import { Link } from 'react-router-dom'

export const repository = 'https://github.com/SammyRyuga/patchdna'

export function Brand() {
  return <Link className="wordmark" to="/" aria-label="PatchDNA home">
    <span className="brand-icon"><Dna size={21} strokeWidth={2.2} aria-hidden="true" /></span>
    <span>Patch<span className="brand-dna">DNA</span></span>
  </Link>
}
