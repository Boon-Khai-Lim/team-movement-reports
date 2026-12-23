import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowRight, ArrowRightLeft, Clock3, Copy, FileText, Info, MapPin, Search, Shield, Users, CheckCheck, X } from 'lucide-react'
import { toast } from 'sonner'
import { getPersonnel } from '@/lib/personnel'

type Person = { id: string; unit: string; rank: string; name: string; platoon: number }
type Mode = 'single' | 'inclusion' | 'exclusion' | 'entire' | 'platoon1' | 'platoon2' | 'platoon1Except' | 'platoon2Except'
const locations = ['AI BUILDING', 'NON-MUSLIM COOKHOUSE', 'MUSLIM COOKHOUSE', 'KHATIB CAMP MAIN GATE', 'SOC GROUND', 'STADIUM', 'FCC', '24 SA TRAINING SHED', '24SA', 'XENON GARAGE']
const destinations = [...locations, 'ADT', 'GUNHILL TRAINING SHED', 'OWG']
const modes: { value: Mode; title: string; description: string }[] = [
  { value: 'inclusion', title: 'Selected Personnel', description: 'Only the personnel you select are moving' },
  { value: 'exclusion', title: 'Everyone Except', description: 'All personnel, excluding your selection' },
  { value: 'entire', title: 'Entire Unit', description: 'Report movement for the whole unit' },
  { value: 'single', title: 'Single Cadet', description: 'Report movement for one cadet' },
  { value: 'platoon1', title: 'Platoon 1', description: 'Report movement for Platoon 1' },
  { value: 'platoon2', title: 'Platoon 2', description: 'Report movement for Platoon 2' },
  { value: 'platoon1Except', title: 'Platoon 1 Except', description: 'Platoon 1 movement, excluding selected cadets' },
  { value: 'platoon2Except', title: 'Platoon 2 Except', description: 'Platoon 2 movement, excluding selected cadets' },
]
function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="field"><span>{label}</span>{children}</label> }
type ParadeEntry = { cadet: string; description: string; startDate: string; endDate: string }
const parseLegacyParadeEntry = (raw: string): ParadeEntry => {
  const parts=raw.split('\n'); const cadet=parts[0]||''; const rest=parts.slice(1)
  const datePattern=/^(\d{6})(?:\s*[-–]\s*(\d{6}))?$/
  let startDate='',endDate=''
  const description=rest.filter(line=>{ const match=line.trim().match(datePattern); if(!match) return true; const convert=(v:string)=>'20'+v.slice(4,6)+'-'+v.slice(2,4)+'-'+v.slice(0,2); startDate=convert(match[1]); endDate=match[2]?convert(match[2]):''; return false }).join('\n')
  return {cadet,description,startDate,endDate}
}
const isParadeEntryActiveOnDate = (entry: ParadeEntry, date: string) =>
  (!entry.startDate || entry.startDate <= date) && (!entry.endDate || entry.endDate >= date)
const localDateValue = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
const localTimeValue = (d = new Date()) => `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`
const timePeriod = (v?: string) => { const digits=(v || localTimeValue()).replace(/[^0-9]/g,''); const hour=Number(digits.length>=2?digits.slice(0,2):'0'); return hour<12?'Morning':hour<18?'Afternoon':'Evening' }
const makeGreeting = (audience: 'Trainers' | 'Sirs, Ma’am, and Trainers', v?: string) => `Good ${timePeriod(v)} ${audience},`
export default function Home() {
  const [people, setPeople] = useState<Person[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [template, setTemplate] = useState('Morning')
  const [greeting, setGreeting] = useState('Good Morning Trainers,')
  const [time, setTime] = useState('')
  const [unitDesignation, setUnitDesignation] = useState('86th FAOCC')
  const [origin, setOrigin] = useState('')
  const [destination, setDestination] = useState('')
  const [mode, setMode] = useState<Mode>('inclusion')
  const [selected, setSelected] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [date, setDate] = useState('')
  const [workspaceSection, setWorkspaceSection] = useState<'faocc' | 'fata' | 'cadetlist'>('faocc')
  const [activeTab, setActiveTab] = useState<'reports' | 'emart' | 'bookinout' | 'appointment' | 'reportsick' | 'sickupdate' | 'cadetlist' | 'fata-bookout' | 'fata-ration' | 'fata-movement' | 'fata-sick' | 'fata-sickupdate' | 'fata-appointment' | 'fata-emart' | 'paradestate' | 'fata-paradestate' | 'fata-bibo-ic' | 'fata-general-questions' | 'faocc-general'>('reports')
  const [fataGreeting, setFataGreeting] = useState(() => makeGreeting('Sirs, Ma’am, and Trainers'))
  const [fataTime, setFataTime] = useState('1817')
  const [fataBiboGreeting, setFataBiboGreeting] = useState(() => makeGreeting('Sirs, Ma’am, and Trainers'))
  const [fataBiboPresent, setFataBiboPresent] = useState('5')
  const [fataBiboTotal, setFataBiboTotal] = useState('6')
  const [fataBiboTime, setFataBiboTime] = useState(() => { const n=new Date(); return String(n.getHours()).padStart(2,'0')+String(n.getMinutes()).padStart(2,'0') })
  const [fataBiboAbsences, setFataBiboAbsences] = useState<Array<{name:string;reason:string;startDate:string;endDate:string}>>([])
  const [fataGeneralGreeting, setFataGeneralGreeting] = useState('Good Morning Sirs, Ma’am, and Trainers,')
  const [fataGeneralContent, setFataGeneralContent] = useState('')
  const [faoccGeneralGreeting, setFaoccGeneralGreeting] = useState('Good Morning Trainers,')
  const [faoccGeneralContent, setFaoccGeneralContent] = useState('')

  const [fataMeal, setFataMeal] = useState('Dinner')
  const [fataUnit, setFataUnit] = useState('24 SA HQ')
  const [fataPresentCadets, setFataPresentCadets] = useState('5')
  const [fataTotalCadets, setFataTotalCadets] = useState('6')
  const [fataAbsences, setFataAbsences] = useState([{ name: 'FATA6 OCT ENG CERISE', reason: '2D MC', startDate: '2026-12-22', endDate: '2026-12-23' }])
  const [fataMovementUnit, setFataMovementUnit] = useState('76th BTACC')
  const [fataOrigin, setFataOrigin] = useState('MUSLIM COOKHOUSE')
  const [fataDestination, setFataDestination] = useState('24SA')
  const [fataSelected, setFataSelected] = useState<string[]>([])
  const [fataMode, setFataMode] = useState<Mode>('inclusion')
  const [fataSearch, setFataSearch] = useState('')
  const [fataNric, setFataNric] = useState('')
  const [fataSymptoms, setFataSymptoms] = useState('')
  const [fataAllergies, setFataAllergies] = useState('')
  const [cadetSearch, setCadetSearch] = useState('')
  const [cadetUnit, setCadetUnit] = useState('')
  const [cadetRank, setCadetRank] = useState('OCT')
  const [cadetName, setCadetName] = useState('')
  const [editingCadet, setEditingCadet] = useState('')
  const [cadetPlatoon, setCadetPlatoon] = useState('1')
  const [sickType, setSickType] = useState<'RSI' | 'RSO'>('RSI')
  const [sickTemplate, setSickTemplate] = useState('Morning')
  const [sickGreeting, setSickGreeting] = useState('Good Morning Trainers,')
  const [sickSelected, setSickSelected] = useState('')
  const [sickSearch, setSickSearch] = useState('')
  const [sickNric, setSickNric] = useState('')
  const [sickSymptoms, setSickSymptoms] = useState('')
  const [sickSymptomDetails, setSickSymptomDetails] = useState('')
  const [sickAllergies, setSickAllergies] = useState('')
  const [sickUpdateTemplate, setSickUpdateTemplate] = useState('Morning')
  const [sickUpdateGreeting, setSickUpdateGreeting] = useState('Good Morning Trainers,')
  const [sickUpdateSelected, setSickUpdateSelected] = useState('')
  const [sickUpdateSearch, setSickUpdateSearch] = useState('')
  const [sickUpdateDate, setSickUpdateDate] = useState(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` })
  const [sickUpdateTime, setSickUpdateTime] = useState('')
  const [sickUpdateReason, setSickUpdateReason] = useState('')
  const [sickUpdateLocation, setSickUpdateLocation] = useState('')
  const [sickUpdateStatus, setSickUpdateStatus] = useState('')
  const [sickStatusDays, setSickStatusDays] = useState('')
  const [sickStatusType, setSickStatusType] = useState('')
  const [sickStatusStart, setSickStatusStart] = useState(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` })
  const [sickUpdateMedications, setSickUpdateMedications] = useState<string[]>([''])
  const sickStatusPresets = ['LIGHT DUTY','MC','REST IN BUNK','EXCUSE UNIFORM','EXCUSE BOOTS','EXCUSE SHOES','EXCUSE UPPER LIMB','EXCUSE LOWER LIMB','EXCUSE HEAVY LOAD','EXCUSE RMJ']
  const [emartTemplate, setEmartTemplate] = useState('Morning')
  const [emartGreeting, setEmartGreeting] = useState('Good Morning Trainers,')
  const [emartSelected, setEmartSelected] = useState<string[]>([])
  const [emartSearch, setEmartSearch] = useState('')
  const [bookType, setBookType] = useState<'in' | 'out'>('in')
  const [bookTemplate, setBookTemplate] = useState('Morning')
  const [bookGreeting, setBookGreeting] = useState('Good Morning Trainers,')
  const [bookSelectionMode, setBookSelectionMode] = useState<'single' | 'multiple'>('multiple')
  const [bookSelected, setBookSelected] = useState<string[]>([])
  const [bookSearch, setBookSearch] = useState('')
  const [bookLocation, setBookLocation] = useState('AI BUILDING')
  const [bookTime, setBookTime] = useState('')
  const [appointmentTemplate, setAppointmentTemplate] = useState('Morning')
  const [appointmentGreeting, setAppointmentGreeting] = useState('Good Morning Trainers,')
  const [appointmentSelected, setAppointmentSelected] = useState('')
  const [appointmentSearch, setAppointmentSearch] = useState('')
  const [appointmentReference, setAppointmentReference] = useState('')
  const [appointmentLocation, setAppointmentLocation] = useState('')
  const [appointmentDate, setAppointmentDate] = useState('')
  const [appointmentTime, setAppointmentTime] = useState('')
  const [paradeGreeting, setParadeGreeting] = useState(() => makeGreeting('Trainers'))
  const paradeToday = (() => { const d = new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0') })()
  const [paradeDate, setParadeDate] = useState(() => localDateValue())
  const [paradeTime, setParadeTime] = useState(() => localTimeValue())
  const setParadeCurrentTime = () => { const now = new Date(); setParadeTime(`${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`) }
  const [paradeStrengths, setParadeStrengths] = useState(() => {
    const defaults = { totalCurrent:'48', totalTotal:'50', faCurrent:'15', faTotal:'15', liaisonCurrent:'23', liaisonTotal:'24', fataCurrent:'5', fataTotal:'6', mortarCurrent:'5', mortarTotal:'5', attachedCurrent:'00', attachedTotal:'00' }
    try {
      const saved = JSON.parse(localStorage.getItem('faocc-parade-strengths-'+paradeToday) || 'null')
      if (!saved) return defaults
      const split = (value:string, current:string, total:string) => { if (!value) return {}; const parts=value.split('/'); return { [current]:parts[0]||defaults[current as keyof typeof defaults], [total]:parts[1]||defaults[total as keyof typeof defaults] } }
      return { ...defaults, ...saved, ...split(saved.total,'totalCurrent','totalTotal'), ...split(saved.fa,'faCurrent','faTotal'), ...split(saved.liaison,'liaisonCurrent','liaisonTotal'), ...split(saved.fata,'fataCurrent','fataTotal'), ...split(saved.mortar,'mortarCurrent','mortarTotal'), ...split(saved.attached,'attachedCurrent','attachedTotal') }
    } catch { return defaults }
  })
  const paradeSections = ['Appointments','Overseas','Leaves','Reporting Sick','Statuses','MC','C+ Cases','Pending Appointments','Pending Overseas','Punishments','Confinements'] as const
  const paradeLegacyDefaults: Record<string,string[]> = { 'Appointments':['L203 OCT WU JUN EN, JAYDEN\nTMUA\n070126'], 'Overseas':[], 'Leaves':[], 'Reporting Sick':[], 'Statuses':['FATA2 OCT AI BOXUAN\nPERMANENT EXCUSE CAMO CREAM','L204 OCT CAYDEN NG KEI CHUN\n84D EXCUSE CAMO CREAM\n131026-040127','FA101 OCT TAN YU QIAN\n1D LD\n221226-221226','FA208 OCT KHOO KAI EN, DONOVAN\n2D LD\n211226-221226','L302 OCT RICK ANG JIA LE\n2D LD\n211226-221226','L307 OCT HARISH S/O GANESEN\n2D LD\n211226-221226'], 'MC':['L305 OCT IAN LEE RAY MING\n3D MC\n201226-221226','FATA6 OCT ENG CERISE\n2D MC\n221226-231226'], 'C+ Cases':[], 'Pending Appointments':[], 'Pending Overseas':[], 'Punishments':['FATA2 OCT AI BOXUAN\nLATE FOR OFFICIAL DUTY\n+4-4\n241226, 271226'], 'Confinements':['L302 OCT RICK ANG JIA LE\nCARRYING G11 STAND UPSIDE DOWN - SAFETY BREACH\n1D CONFINEMENT\n271226-281226'] }
  const loadParadeEntries = (stableKey:string, legacyPrefix:string, sections:readonly string[], excluded:Record<string,string[]>) => {
    const empty = Object.fromEntries(sections.map(section=>[section,[] as ParadeEntry[]])) as Record<string,ParadeEntry[]>
    try {
      const legacyKeys = Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter((key):key is string=>!!key && key.startsWith(legacyPrefix))
      const sources = [localStorage.getItem(stableKey),...legacyKeys.map(key=>localStorage.getItem(key))].filter((value):value is string=>!!value)
      const merged = {...empty}
      const excludedEntries = Object.fromEntries(Object.entries(excluded).map(([section,items])=>[section,items.map(parseLegacyParadeEntry)])) as Record<string,ParadeEntry[]>
      for (const source of sources) {
        try {
          const parsed = JSON.parse(source) as Record<string,any[]>
          for (const section of sections) {
            const alias = section === 'Appointments' ? 'Medical Appointments' : section
            const entries = parsed[section] || parsed[alias] || []
            for (const raw of entries) {
              const entry = typeof raw === 'string' ? parseLegacyParadeEntry(raw) : raw as ParadeEntry
              if (!entry || !entry.cadet || !entry.description) continue
              if ((excludedEntries[section]||[]).some(seed=>seed.cadet===entry.cadet && seed.description===entry.description && seed.startDate===entry.startDate && seed.endDate===entry.endDate)) continue
              const fingerprint = [entry.cadet,entry.description,entry.startDate,entry.endDate].join('|')
              if (!merged[section].some(item=>[item.cadet,item.description,item.startDate,item.endDate].join('|')===fingerprint)) merged[section].push(entry)
            }
          }
        } catch { /* Skip malformed saved days while recovering valid records. */ }
      }
      localStorage.setItem(stableKey,JSON.stringify(merged))
      legacyKeys.forEach(key=>localStorage.removeItem(key))
      return merged
    } catch { return empty }
  }
  const [paradeEntries, setParadeEntries] = useState<Record<string,ParadeEntry[]>>(() => loadParadeEntries('faocc-parade-state','faocc-parade-state-',paradeSections,paradeLegacyDefaults))
  const [paradeDrafts, setParadeDrafts] = useState<Record<string,ParadeEntry>>({})
  const fataParadeSections = ['Reporting Sick','Statuses','MC','Medical Appointments','Punishments'] as const
  const [fataParadeGreeting, setFataParadeGreeting] = useState(() => { try { return JSON.parse(localStorage.getItem('fata-parade-header-'+paradeToday) || '{}').greeting || 'Good Afternoon Sirs, Ma’am, and Trainers,' } catch { return 'Good Afternoon Sirs, Ma’am, and Trainers,' } })
  const [fataParadeDate, setFataParadeDate] = useState(() => { try { return JSON.parse(localStorage.getItem('fata-parade-header-'+paradeToday) || '{}').date || paradeToday } catch { return paradeToday } })
  const [fataParadeCurrent, setFataParadeCurrent] = useState(() => { try { const h=JSON.parse(localStorage.getItem('fata-parade-header-'+paradeToday)||'{}'); return h.current || (h.strength||'5/6').split('/')[0] } catch { return '5' } })
  const [fataParadeTotal, setFataParadeTotal] = useState(() => { try { const h=JSON.parse(localStorage.getItem('fata-parade-header-'+paradeToday)||'{}'); return h.total || (h.strength||'5/6').split('/')[1] || '6' } catch { return '6' } })
  const emptyParadeDraft = ():ParadeEntry => ({cadet:'',description:'',startDate:'',endDate:''})
  const addParadeEntry = (section:string) => { const draft=paradeDrafts[section]||emptyParadeDraft(); if(!draft.cadet){toast.error('Please select a cadet before adding this entry.');return} if(!draft.description.trim()){toast.error('Please enter a description before adding this entry.');return} setParadeEntries(current=>({...current,[section]:[...(current[section]||[]),{...draft}]})); setParadeDrafts(current=>({...current,[section]:emptyParadeDraft()})); toast.success(`${section} entry added.`) }
  const removeParadeEntry = (section:string,entry:ParadeEntry) => setParadeEntries(current=>({...current,[section]:(current[section]||[]).filter(item=>item!==entry)}))
  const formatParadeDate = (value:string) => value ? (/^\d{4}-\d{2}-\d{2}$/.test(value) ? value.slice(8,10)+value.slice(5,7)+value.slice(2,4) : value) : ''
  const formatParadeEntry = (entry:ParadeEntry) => [entry.cadet,entry.description,entry.startDate&&entry.endDate?(entry.startDate===entry.endDate?formatParadeDate(entry.startDate):formatParadeDate(entry.startDate)+'-'+formatParadeDate(entry.endDate)):entry.startDate?formatParadeDate(entry.startDate):''].filter(Boolean).join('\n')
  const fataParadeLegacyDefaults: Record<string,string[]> = { 'Reporting Sick': [], 'Statuses': [], 'MC': ['FATA6 OCT ENG CERISE\n2D MC\n231226-241226'], 'Medical Appointments': [], 'Punishments': ['FATA2 OCT AI BOXUAN\nLATE FOR OFFICIAL DUTY\n+4-4\n241226, 271226'] }
  const [fataParadeEntries, setFataParadeEntries] = useState<Record<string,ParadeEntry[]>>(() => loadParadeEntries('fata-parade-state','fata-parade-state-',fataParadeSections,fataParadeLegacyDefaults))
  const [fataParadeDrafts, setFataParadeDrafts] = useState<Record<string,ParadeEntry>>({})
  const addFataParadeEntry = (section:string) => { const draft=fataParadeDrafts[section]||emptyParadeDraft(); if(!draft.cadet||!draft.description.trim()) return; setFataParadeEntries(current=>({...current,[section]:[...(current[section]||[]),draft]})); setFataParadeDrafts(current=>({...current,[section]:emptyParadeDraft()})) }
  const removeFataParadeEntry = (section:string,entry:ParadeEntry) => setFataParadeEntries(current=>({...current,[section]:(current[section]||[]).filter(item=>item!==entry)}))
  async function refresh() {
    setLoading(true); setLoadError(false)
    try { const base = await getPersonnel(); const saved = localStorage.getItem('faocc-cadet-roster'); const parsed = saved ? JSON.parse(saved) as Person[] : base; const fataIds: Record<string, string> = { 'LIM BOON KHAI': 'FATA1', 'AI BOXUAN': 'FATA2', 'JOSHUA KEE JIAWEI': 'FATA3', 'ANG KAI YUE STANLEY': 'FATA4', 'KHOR KAI CE': 'FATA5', 'ENG CERISE': 'FATA6' }; const updated = parsed.map(person => fataIds[person.name] ? { ...person, unit: fataIds[person.name] } : person); setPeople(updated); } catch { setLoadError(true) } finally { setLoading(false) }
  }
  useEffect(() => {
    void refresh()
    const now = new Date(); setDate(now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))
    const period = timePeriod()
    setTemplate(period); setGreeting(`Good ${period} Trainers,`)
    setSickTemplate(period); setSickGreeting(`Good ${period} Trainers,`)
    setEmartTemplate(period); setEmartGreeting(`Good ${period} Trainers,`)
    setFataGreeting(`Good ${period} Sirs, Ma’am, and Trainers,`)
    setFataBiboGreeting(`Good ${period} Sirs, Ma’am, and Trainers,`)
    setFataGeneralGreeting(`Good ${period} Sirs, Ma’am, and Trainers,`)
    setFaoccGeneralGreeting(`Good ${period} Trainers,`)
    setParadeGreeting(`Good ${period} Trainers,`)
    setFataParadeGreeting(`Good ${period} Sirs, Ma’am, and Trainers,`)
    setSickUpdateTemplate(period); setSickUpdateGreeting(`Good ${period} Trainers,`)
    setBookTemplate(period); setBookGreeting(`Good ${period} Trainers,`)
    setAppointmentTemplate(period); setAppointmentGreeting(`Good ${period} Trainers,`)
  }, [])
  useEffect(() => { if (!loading && !loadError) localStorage.setItem('faocc-cadet-roster', JSON.stringify(people)) }, [people, loading, loadError])
  useEffect(() => { localStorage.setItem('faocc-parade-state', JSON.stringify(paradeEntries)) }, [paradeEntries])
  useEffect(() => { localStorage.setItem('faocc-parade-strengths-'+paradeToday, JSON.stringify(paradeStrengths)) }, [paradeStrengths, paradeToday])
  useEffect(() => { localStorage.setItem('fata-parade-state', JSON.stringify(fataParadeEntries)) }, [fataParadeEntries])
  useEffect(() => { localStorage.setItem('fata-parade-header-'+paradeToday, JSON.stringify({ greeting:fataParadeGreeting, date:fataParadeDate, current:fataParadeCurrent, total:fataParadeTotal })) }, [fataParadeGreeting, fataParadeDate, fataParadeCurrent, fataParadeTotal, paradeToday])
  const orderedPeople = [...people].sort((a, b) => {
    const group = (unit: string) => {
      const value = unit.trim().toUpperCase()
      if (/^M\d/.test(value)) return 0
      if (/^FATA/.test(value)) return 1
      if (/^FA/.test(value)) return 2
      if (/^L/.test(value)) return 3
      return 4
    }
    const groupDifference = group(a.unit) - group(b.unit)
    return groupDifference || a.unit.localeCompare(b.unit, undefined, { numeric: true })
  })
  const filtered = orderedPeople.filter(p => `${p.unit} ${p.rank} ${p.name}`.toLowerCase().includes(search.toLowerCase()))
  const fataPeople = orderedPeople.filter(p => /^FATA[1-6]$/i.test(p.unit.trim()))
  const selectorPeople = workspaceSection === 'fata' ? fataPeople : orderedPeople
  const fataSelectedPeople = fataPeople.filter(p => fataSelected.includes(p.id))
  const fataIncludedPeople = fataMode === 'entire' ? fataPeople : fataMode === 'exclusion' ? fataPeople.filter(p => !fataSelected.includes(p.id)) : fataMode === 'single' ? fataSelectedPeople.slice(0, 1) : fataSelectedPeople
  const fataPickerNeeded = fataMode !== 'entire'
  const filteredFataPeople = fataPeople.filter(p => `${p.unit} ${p.rank} ${p.name}`.toLowerCase().includes(fataSearch.toLowerCase()))
  const needsSelection = mode === 'single' || mode === 'inclusion' || mode === 'exclusion' || mode === 'platoon1Except' || mode === 'platoon2Except'
  const selectedPeople = orderedPeople.filter(p => selected.includes(p.id))
  const exceptPlatoon = mode === 'platoon1Except' ? 1 : mode === 'platoon2Except' ? 2 : null
  const platoonPeople = exceptPlatoon !== null ? people.filter(p => p.platoon === exceptPlatoon) : []
  const selectedExceptions = selectedPeople.filter(p => exceptPlatoon !== null && p.platoon === exceptPlatoon)
  const count = mode === 'entire' ? people.length : mode === 'exclusion' ? people.length - selectedPeople.length : exceptPlatoon !== null ? platoonPeople.length - selectedExceptions.length : mode.startsWith('platoon') ? people.filter(p => p.platoon === (mode === 'platoon1' ? 1 : 2)).length : selectedPeople.length
  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); toast.success('Copied to clipboard') } catch { toast.error('Clipboard unavailable. Select the report text and copy it manually.') }
  }
  const sickPerson = people.find(p => p.id === sickSelected)
  const sickName = sickPerson ? `${sickPerson.unit} ${sickPerson.rank} ${sickPerson.name}` : '[SELECT CADET]'
  const sickUpdatePerson = selectorPeople.find(p => p.id === sickUpdateSelected)
  const sickUpdateName = sickUpdatePerson ? `${sickUpdatePerson.unit} ${sickUpdatePerson.rank} ${sickUpdatePerson.name}` : '[SELECT CADET]'
  const sickUpdateMedicationLines = sickUpdateMedications.map(m => m.trim()).filter(Boolean).map((m, i) => `${i+1}. ${m}`).join('\n')
  const formatSickDate = (value: string) => value ? value.slice(8,10)+value.slice(5,7)+value.slice(2,4) : '[DDMMYY]'
  const sickStatusEnd = (() => { if (!sickStatusStart || !sickStatusDays) return ''; const d = new Date(sickStatusStart+'T12:00:00'); d.setDate(d.getDate()+parseInt(sickStatusDays,10)-1); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` })()
  const sickStructuredStatus = sickStatusDays && sickStatusType ? `${sickStatusDays} ${sickStatusType} ${formatSickDate(sickStatusStart)} - ${formatSickDate(sickStatusEnd)}` : ''
  const sickStatusLines = [sickUpdateStatus.trim().toUpperCase(), sickStructuredStatus].filter(Boolean).join('\n')
  const sickUpdatePreview = `${sickUpdateGreeting.trim() || '[GREETING]'}\n\n${sickUpdateName} reported sick on ${formatSickDate(sickUpdateDate)}, ${sickUpdateTime.trim() || '[TIME]'}hrs for ${sickUpdateReason.trim().toUpperCase() || '[REASON / INJURY]'} at ${sickUpdateLocation.trim().toUpperCase() || '[MEDICAL CENTRE]'}.\n\nStatus:\n${sickStatusLines || '[STATUS]'}\n\nMedication:\n${sickUpdateMedicationLines || '1. [MEDICATION]'}\n\nThank you ${workspaceSection === 'fata' ? 'Sirs, Ma’am, and Trainers' : 'Trainers'}.`
  const sickPreview = sickType === 'RSO'
    ? `${sickGreeting.trim() || '[GREETING]'}\n\n${sickName} is requesting permission to report sick outside due to ${sickSymptoms.trim().toUpperCase() || '[SYMPTOMS]'}:\n\n1. ${sickName}\n\n2. ${sickNric.trim() || '[NRIC NUMBER]'}\n\n3. ${sickSymptomDetails.trim().toUpperCase() || '[FURTHER ELABORATION OF SYMPTOMS]'}\n\n4. ${sickAllergies.trim().toUpperCase() || '[ALLERGIES TO MEDICATION]'}\n\nThank you ${workspaceSection === 'fata' ? 'Sirs, Ma’am, and Trainers' : 'Trainers'}.`
    : `${sickGreeting.trim() || '[GREETING]'}\n\n${sickName} is requesting to report sick due to ${sickSymptoms.trim().toUpperCase() || '[SYMPTOMS]'}\n\nThank you ${workspaceSection === 'fata' ? 'Sirs, Ma’am, and Trainers' : 'Trainers'}.`
  const appointmentPerson = selectorPeople.find(p => p.id === appointmentSelected)
  const appointmentName = appointmentPerson ? `${appointmentPerson.unit} ${appointmentPerson.rank} ${appointmentPerson.name}` : '[SELECT CADET]'
  const appointmentDatePreview = appointmentDate ? appointmentDate.slice(8,10)+appointmentDate.slice(5,7)+appointmentDate.slice(2,4) : '[DDMMYY]'
  const appointmentPreview = `${appointmentGreeting.trim() || '[GREETING]'}\n\n${appointmentName} is requesting approval for an appointment @ ${appointmentLocation.trim() || '[LOCATION]'} on ${appointmentDatePreview}, ${appointmentTime || '[TIME]'} HRS.\n\n1. ${appointmentName}\n2. ${appointmentReference.trim() || '[NRIC NUMBER]'}\n3. APPOINTMENT @ ${appointmentLocation.trim() || '[LOCATION]'}\n\nThank you ${workspaceSection === 'fata' ? 'Sirs, Ma’am, and Trainers' : 'Trainers'}.`
  const bookPeople = selectorPeople.filter(p => bookSelected.includes(p.id))
  const bookNames = bookPeople.map(p => `${p.unit} ${p.rank} ${p.name}`).join('\n')
  const bookPersonName = bookPeople[0] ? `${bookPeople[0].unit} ${bookPeople[0].rank} ${bookPeople[0].name}` : '[SELECT CADET]'
  const bookLocationText = bookLocation.trim() || (bookType === 'in' ? '[REACHED LOCATION]' : '[DEPARTURE LOCATION]')
  const bookTimeText = bookTime || '[TIME]'
  const bookSentence = bookSelectionMode === 'single'
    ? bookType === 'in' ? `${bookPersonName} has booked into KHATIB CAMP and reached ${bookLocationText} as at ${bookTimeText}HRS.` : `${bookPersonName} has left ${bookLocationText} and booked out of KHATIB CAMP as at ${bookTimeText}HRS.`
    : bookType === 'in' ? `The following cadets have booked in to KHATIB CAMP and reached ${bookLocationText} as at ${bookTimeText}HRS.` : `The following cadets have booked out of KHATIB CAMP from ${bookLocationText} as at ${bookTimeText}HRS.`
  const bookPreview = `${bookGreeting.trim() || '[GREETING]'}\n\n${bookSentence}${bookSelectionMode === 'multiple' && bookNames ? `\n\n${bookNames}` : ''}\n\nThank you ${workspaceSection === 'fata' ? 'Sirs, Ma’am, and Trainers' : 'Trainers'}.`
  const movementFrom = origin.trim().toUpperCase() || '[ORIGIN]'
  const movementTo = destination.trim().toUpperCase() || '[DESTINATION]'
  const movementNames = exceptPlatoon !== null ? selectedExceptions.map(p => `${p.unit} ${p.rank} ${p.name}`).join('\n') : mode === 'entire' || mode === 'platoon1' || mode === 'platoon2' ? people.filter(p => mode === 'entire' || p.platoon === (mode === 'platoon1' ? 1 : 2)).map(p => `${p.unit} ${p.rank} ${p.name}`).join('\n') : selectedPeople.map(p => `${p.unit} ${p.rank} ${p.name}`).join('\n')
  const movementSubject = mode === 'single' && selectedPeople[0] ? `${selectedPeople[0].unit} ${selectedPeople[0].rank} ${selectedPeople[0].name}` : mode === 'entire' ? unitDesignation : mode === 'platoon1' ? 'PLATOON 1' : mode === 'platoon2' ? 'PLATOON 2' : mode === 'platoon1Except' ? 'PLATOON 1 less the following cadets' : mode === 'platoon2Except' ? 'PLATOON 2 less the following cadets' : mode === 'exclusion' ? (unitDesignation === '86th FAOCC less the MTR cadets' ? `86th FAOCC less the MTR cadets and the following cadet${selectedPeople.length === 1 ? '' : 's'}` : `${unitDesignation} less the following cadet${selectedPeople.length === 1 ? '' : 's'}`) : 'The following cadets'
  const movementVerb = mode === 'inclusion' || mode === 'platoon1Except' || mode === 'platoon2Except' ? 'have' : 'has'
  const movementPreview = `${greeting.trim() || '[GREETING]'}\n\n${mode === 'single' && selectedPeople[0] ? `${movementSubject.toUpperCase()} has left ${movementFrom} and reached ${movementTo} as at ${time || '[TIME]'} HRS.` : `${movementSubject} ${movementVerb} left ${movementFrom} and reached ${movementTo} as at ${time || '[TIME]'}HRS.`}${needsSelection && mode !== 'single' && movementNames ? `\n\n${movementNames}` : ''}\n\nThank you ${workspaceSection === 'fata' ? 'Sirs, Ma’am, and Trainers' : 'Trainers'}.`
  const fataSelectionNames = (fataMode === 'exclusion' ? fataSelectedPeople : fataIncludedPeople).map(p => `${p.unit} ${p.rank} ${p.name}`).join('\n')
  const fataSelectionSubject = fataMode === 'single' && fataIncludedPeople[0]
    ? `${fataIncludedPeople[0].unit} ${fataIncludedPeople[0].rank} ${fataIncludedPeople[0].name}`
    : fataMode === 'inclusion' ? 'The following cadets'
    : fataMode === 'exclusion' ? `${fataMovementUnit.trim() || 'FATA'} less the following cadet${fataSelectedPeople.length === 1 ? '' : 's'}`
    : (fataMovementUnit.trim() || 'FATA')
  const fataSelectionVerb = fataMode === 'inclusion' ? 'have' : 'has'
  const fataSelectionDetails = fataMode !== 'entire' && fataSelectionNames ? `\n\n${fataSelectionNames}` : ''
  const fataAbsenceText = fataAbsences.map(item => [item.name.trim(), item.reason.trim(), item.startDate && item.endDate ? `(${formatParadeDate(item.startDate)}-${formatParadeDate(item.endDate)})` : item.startDate ? `(${formatParadeDate(item.startDate)})` : ''].filter(Boolean).join('\n')).filter(Boolean).join('\n\n') || 'NIL'
  const fataBiboAbsenceText = fataBiboAbsences.map(item => [item.name.trim(), item.reason.trim(), item.startDate && item.endDate ? `(${formatParadeDate(item.startDate)} - ${formatParadeDate(item.endDate)})` : item.startDate ? `(${formatParadeDate(item.startDate)})` : ''].filter(Boolean).join('\n')).filter(Boolean).join('\n\n') || 'NIL'
  const fataBiboPreview = `${fataBiboGreeting.trim() || '[GREETING]'}\n\n${fataBiboPresent || '0'}/${fataBiboTotal || '0'} cadets have booked in at ${fataBiboTime || '[TIME]'}hrs.\n\nNot Present in Camp:\n${fataBiboAbsenceText}\n\nThank you Sirs, Ma'am, and Trainers.`
  const fataGeneralPreview = `${fataGeneralGreeting.trim() || '[GREETING]'}\n\n${fataGeneralContent || '[TEXT]'}\n\nThank you Sirs, Ma’am, and Trainers.`
  const fataRationPreview = `${fataGreeting.trim() || '[GREETING]'}\n\n${fataPresentCadets || '0'}/${fataTotalCadets || '0'} cadets have scanned for our ${fataMeal} ration under ${fataUnit}.\n\nNot Present in Camp:\n${fataAbsenceText}\n\nThank you Sirs, Ma’am, and Trainers.`
  const fataMovementPreview = `${fataGreeting.trim() || '[GREETING]'}\n\n${fataMode === 'single' ? `${fataSelectionSubject.toUpperCase()} has left ${(fataOrigin || '[ORIGIN]').toUpperCase()} and reached ${(fataDestination || '[DESTINATION]').toUpperCase()} as at ${fataTime || '[TIME]'} HRS.` : `${fataSelectionSubject} ${fataSelectionVerb} left ${fataOrigin || '[ORIGIN]'} and reached ${fataDestination || '[DESTINATION]'} as at ${fataTime || '[TIME]'}HRS.${fataSelectionDetails}`}\n\nThank you Sirs, Ma’am, and Trainers.`
  const fataSickPerson = fataIncludedPeople[0]
  const fataSickName = fataSickPerson ? `${fataSickPerson.unit} ${fataSickPerson.rank} ${fataSickPerson.name}` : '[SYN ID] OCT [FULL NAME]'
  const fataSickPreview = `${fataGreeting.trim() || '[GREETING]'}\n\n${fataSickName} is requesting permission to report sick due to ${fataSymptoms.trim().toUpperCase() || '[SYMPTOMS]'}:\n\n1. ${fataSickName}\n2. ${fataNric.trim() || '[NRIC]'}\n3. ${fataSymptoms.trim().toUpperCase() || '[SYMPTOMS]'}\n4. ${fataAllergies.trim().toUpperCase() || 'NIL'}\n\nThank you Sirs, Ma’am, and Trainers.`
  const activeParadeEntries = Object.fromEntries(paradeSections.map(section=>[section,(paradeEntries[section]||[]).filter(entry=>section === 'Appointments' ? (!entry.startDate || entry.startDate >= (paradeDate||paradeToday)) : section === 'Punishments' || (section === 'Statuses' && !entry.startDate && !entry.endDate) ? true : isParadeEntryActiveOnDate(entry,paradeDate||paradeToday))])) as Record<string,ParadeEntry[]>
  const activeFataParadeEntries = Object.fromEntries(fataParadeSections.map(section=>[section,(fataParadeEntries[section]||[]).filter(entry=>section === 'Punishments' || (section === 'Statuses' && !entry.startDate && !entry.endDate) ? true : isParadeEntryActiveOnDate(entry,fataParadeDate||paradeToday))])) as Record<string,ParadeEntry[]>
  const paradeStatePreview = [paradeGreeting.trim() || '[GREETING]', '', '*PARADE STATE*', `CAA: ${formatParadeDate(paradeDate) || '[DDMMYY]'} ${paradeTime ? paradeTime.replace(':','')+'HRS' : '[HHMM]HRS'}`, `Total Strength: ${paradeStrengths.totalCurrent}/${paradeStrengths.totalTotal}`, `FA Strength: ${paradeStrengths.faCurrent}/${paradeStrengths.faTotal}`, `LIAISON Strength: ${paradeStrengths.liaisonCurrent}/${paradeStrengths.liaisonTotal}`, `FATA Strength: ${paradeStrengths.fataCurrent}/${paradeStrengths.fataTotal}`, `MORTAR Strength: ${paradeStrengths.mortarCurrent}/${paradeStrengths.mortarTotal}`, `Attached Strength (if any): ${paradeStrengths.attachedCurrent}/${paradeStrengths.attachedTotal}`, '', ...paradeSections.flatMap(section => [`*${section.toUpperCase()}*\n${(activeParadeEntries[section] || []).map(formatParadeEntry).join('\n\n') || 'NIL'}`, '']), 'Thank you Trainers.'].join('\n')
  const fataParadeStatePreview = [fataParadeGreeting.trim() || '[GREETING]', '', 'PARADE STATE', `Date: ${formatParadeDate(fataParadeDate) || '[DDMMYY]'}`, `Total Strength: ${fataParadeCurrent}/${fataParadeTotal}`, '', ...fataParadeSections.flatMap(section => [`${section.toUpperCase()}\n${(activeFataParadeEntries[section] || []).map(formatParadeEntry).join('\n\n') || 'NIL'}`, '']), 'Thank you Sirs, Ma’am, and Trainers.'].join('\n')
  return <div className="app-shell">
    <header className="app-header"><div className="header-inner"><a className="brand" href="/team-movement-reports/"><span className="brand-icon"><Shield size={23} strokeWidth={1.8}/></span><span>86th FAOCC<small>REPORT GENERATOR</small></span></a><div className="header-right"><span className="unit-chip"><span/>Unit workspace</span><div className="avatar">86</div></div></div></header>
    <main className="workspace">
      <div className="page-heading"><div><div className="eyebrow">PERSONNEL & OPERATIONS</div><h1>Report Generator<span>.</span></h1><p>Keep your team in step. Create clear, consistent movement reports.</p></div><div className="date-display"><Clock3 size={15}/><span>{date || 'Unit workspace'}</span></div></div>
      <div className="navigation"><div className="tabs workspace-tabs"><button type="button" className={workspaceSection === "faocc" ? "active" : ""} onClick={() => {setWorkspaceSection("faocc");setSickUpdateGreeting(makeGreeting("Trainers"));setAppointmentGreeting(makeGreeting("Trainers"));setBookGreeting(makeGreeting("Trainers"));setEmartGreeting(makeGreeting("Trainers"));setActiveTab("reports")}}>FAOCC</button><button type="button" className={workspaceSection === "fata" ? "active" : ""} onClick={() => {setWorkspaceSection("fata");setFataGreeting(makeGreeting("Sirs, Ma’am, and Trainers"));setParadeGreeting(makeGreeting("Sirs, Ma’am, and Trainers"));setActiveTab("fata-movement")}}>FATA</button><button type="button" className={workspaceSection === "cadetlist" ? "active" : ""} onClick={() => {setWorkspaceSection("cadetlist");setActiveTab("cadetlist")}}><Users size={17}/>Cadet List</button></div><div className="tabs sub-tabs">{workspaceSection === "faocc" ? <><button type="button" className={activeTab === "faocc-general" ? "active" : ""} onClick={() => {setFaoccGeneralGreeting(makeGreeting("Trainers"));setActiveTab("faocc-general")}}>General Questions</button><button type="button" className={activeTab === "paradestate" ? "active" : ""} onClick={() => {setParadeGreeting(makeGreeting("Trainers"));setActiveTab("paradestate")}}>Parade State</button><button type="button" className={activeTab === "reports" ? "active" : ""} onClick={() => setActiveTab("reports")}>Movement Report</button><button type="button" className={activeTab === "reportsick" ? "active" : ""} onClick={() => setActiveTab("reportsick")}>Report Sick</button><button type="button" className={activeTab === "sickupdate" ? "active" : ""} onClick={() => setActiveTab("sickupdate")}>Sick Update</button><button type="button" className={activeTab === "appointment" ? "active" : ""} onClick={() => setActiveTab("appointment")}>Appointments</button><button type="button" className={activeTab === "bookinout" ? "active" : ""} onClick={() => setActiveTab("bookinout")}>Bookin and out</button><button type="button" className={activeTab === "emart" ? "active" : ""} onClick={() => {setEmartTemplate(timePeriod());setEmartGreeting(makeGreeting("Trainers"));setActiveTab("emart")}}>Emart</button></> : workspaceSection === "fata" ? <><button type="button" className={activeTab === "fata-general-questions" ? "active" : ""} onClick={() => setActiveTab("fata-general-questions")}>General Questions</button><button type="button" className={activeTab === "fata-paradestate" ? "active" : ""} onClick={() => {setFataParadeGreeting(makeGreeting("Sirs, Ma’am, and Trainers"));setActiveTab("fata-paradestate")}}>Parade State</button><button type="button" className={activeTab === "fata-movement" ? "active" : ""} onClick={() => {setFataGreeting(makeGreeting("Sirs, Ma’am, and Trainers"));setActiveTab("fata-movement")}}>Movement Report</button><button type="button" className={activeTab === "fata-sick" ? "active" : ""} onClick={() => {setFataMode("single");setFataSelected(ids=>ids.slice(0,1));setFataGreeting(makeGreeting("Sirs, Ma’am, and Trainers"));setActiveTab("fata-sick")}}>Reporting Sick</button><button type="button" className={activeTab === "fata-sickupdate" ? "active" : ""} onClick={() => {setSickUpdateSelected("");setSickUpdateGreeting(makeGreeting("Sirs, Ma’am, and Trainers"));setActiveTab("fata-sickupdate")}}>Sick Update</button><button type="button" className={activeTab === "fata-bookout" ? "active" : ""} onClick={() => {setBookSelected([]);setBookType('in');setBookLocation('24SA');setBookGreeting(makeGreeting("Sirs, Ma’am, and Trainers"));setActiveTab("fata-bookout")}}>BIBO Report</button><button type="button" className={activeTab === "fata-bibo-ic" ? "active" : ""} onClick={() => setActiveTab("fata-bibo-ic")}>BIBO (IC) Report</button><button type="button" className={activeTab === "fata-appointment" ? "active" : ""} onClick={() => {setAppointmentSelected("");setAppointmentGreeting(makeGreeting("Sirs, Ma’am, and Trainers"));setActiveTab("fata-appointment")}}>Appointments</button><button type="button" className={activeTab === "fata-emart" ? "active" : ""} onClick={() => {setEmartSelected([]);setEmartTemplate(timePeriod());setEmartGreeting(makeGreeting("Sirs, Ma’am, and Trainers"));setActiveTab("fata-emart")}}>Emart</button><button type="button" className={activeTab === "fata-ration" ? "active" : ""} onClick={() => {setFataGreeting(makeGreeting("Sirs, Ma’am, and Trainers"));setFataMeal('Dinner');setFataPresentCadets('5');setFataTotalCadets('6');setActiveTab("fata-ration")}}>Ration Report</button></> : null}</div><span className="workspace-note"><span className="status-dot"/>Ready for movement</span></div>
      {activeTab === "fata-ration" || activeTab === "fata-movement" || activeTab === "fata-sick" ? <div className="report-grid">
        <section className="panel form-panel">
          <div className="panel-heading"><span className="section-icon"><FileText size={19}/></span><div><h2>{activeTab === "fata-ration" ? "Ration Report" : activeTab === "fata-movement" ? "Movement Report" : "Reporting Sick"}</h2><p>Enter the details below to generate your FATA report.</p></div><span className="step-indicator">01 / 02</span></div>
          <div className="form-section">
            <div className="section-label"><span>01</span>Report details</div>
            <div className="two-col">
              <Field label="Report template"><div className="input-icon template-select"><select value={fataGreeting.startsWith('Good Morning') ? 'Morning' : fataGreeting.startsWith('Good Afternoon') ? 'Afternoon' : 'Evening'} onChange={e=>setFataGreeting('Good '+e.target.value+' Sirs, Ma’am, and Trainers,')}><option value="Morning">Morning Report</option><option value="Afternoon">Afternoon Report</option><option value="Evening">Evening Report</option></select></div></Field>
              <Field label="Greeting"><input value={fataGreeting} maxLength={200} onChange={e=>setFataGreeting(e.target.value)}/></Field>
            </div>

            {activeTab === "fata-ration" ? <><div className="two-col"><Field label="Meal"><select value={fataMeal} onChange={e=>setFataMeal(e.target.value)}><option>Breakfast</option><option>Lunch</option><option>Dinner</option><option>Supper</option></select></Field><Field label="Unit"><input value={fataUnit} onChange={e=>setFataUnit(e.target.value)}/></Field></div><div className="two-col"><Field label="Number of Present Cadets"><input type="number" min="0" value={fataPresentCadets} onChange={e=>setFataPresentCadets(e.target.value)}/></Field><Field label="Total Cadets"><input type="number" min="0" value={fataTotalCadets} onChange={e=>setFataTotalCadets(e.target.value)}/></Field></div><div className="form-section" style={{padding:'18px 0 0',borderBottom:0}}><div className="picker-label"><span>Not Present in Camp<b>{fataAbsences.length} listed</b></span><button type="button" onClick={()=>setFataAbsences(items=>[...items,{name:'',reason:'',startDate:'',endDate:''}])}>+ Add cadet</button></div><div className="personnel-picker"><div className="personnel-list" style={{maxHeight:'none'}}>{fataAbsences.map((item,index)=><div className="person-row" key={index} style={{display:'block'}}><div className="two-col"><Field label="Cadet name"><select value={item.name} onChange={e=>setFataAbsences(items=>items.map((entry,i)=>i===index?{...entry,name:e.target.value}:entry))}><option value="">Select FATA cadet</option>{fataPeople.map(p=>{const name=`${p.unit} ${p.rank} ${p.name}`;return <option key={p.id} value={name}>{name}</option>})}</select></Field><Field label="Reason"><input value={item.reason} placeholder="2 DAYS MC" onChange={e=>setFataAbsences(items=>items.map((entry,i)=>i===index?{...entry,reason:e.target.value}:entry))}/></Field></div><div className="picker-label"><span>Date range</span><button type="button" onClick={()=>setFataAbsences(items=>items.filter((_,i)=>i!==index))}>Remove</button></div><div className="two-col"><Field label="Start date"><input type="date" value={item.startDate} onChange={e=>setFataAbsences(items=>items.map((entry,i)=>i===index?{...entry,startDate:e.target.value}:entry))}/></Field><Field label="End date"><input type="date" min={item.startDate||undefined} value={item.endDate} onChange={e=>setFataAbsences(items=>items.map((entry,i)=>i===index?{...entry,endDate:e.target.value}:entry))}/></Field></div></div>)}</div></div></div></> : null}
            {activeTab === "fata-movement" ? <><Field label="Unit / Group"><input value={fataMovementUnit} onChange={e=>setFataMovementUnit(e.target.value)}/></Field><div className="location-row"><Field label="Origin"><div className="location-combo"><div className="input-icon"><MapPin size={16}/><input list="locations" value={fataOrigin} onChange={e=>setFataOrigin(e.target.value.toUpperCase())} placeholder="Type or choose location"/></div><select aria-label="Choose FATA origin" value={destinations.includes(fataOrigin) ? fataOrigin : ""} onChange={e=>setFataOrigin(e.target.value)}><option value="">Choose…</option>{destinations.map(l=><option key={l} value={l}>{l}</option>)}</select></div></Field><button type="button" className="swap-button" title="Swap origin and destination" aria-label="Swap origin and destination" onClick={()=>{setFataOrigin(fataDestination);setFataDestination(fataOrigin)}}><ArrowRightLeft size={18}/></button><Field label="Destination"><div className="location-combo"><div className="input-icon"><MapPin size={16}/><input list="locations" value={fataDestination} onChange={e=>setFataDestination(e.target.value.toUpperCase())} placeholder="Type or choose location"/></div><select aria-label="Choose FATA destination" value={destinations.includes(fataDestination) ? fataDestination : ""} onChange={e=>setFataDestination(e.target.value)}><option value="">Choose…</option>{destinations.map(l=><option key={l} value={l}>{l}</option>)}</select></div></Field></div><Field label="Time"><div className="time-row"><div className="input-icon"><Clock3 size={16}/><input inputMode="numeric" maxLength={4} placeholder="e.g. 1836" value={fataTime} onChange={e=>setFataTime(e.target.value.replace(/\\D/g,'').slice(0,4))}/><span className="input-suffix">HRS</span></div><button type="button" className="btn subtle" onClick={()=>{const n=new Date();setFataTime(String(n.getHours()).padStart(2,'0')+String(n.getMinutes()).padStart(2,'0'))}}>Use current time</button></div></Field></> : null}
            {activeTab === "fata-sick" ? <><Field label="NRIC"><input value={fataNric} onChange={e=>setFataNric(e.target.value.toUpperCase())} placeholder="TXXXXXX"/></Field><Field label="Symptoms"><textarea rows={3} value={fataSymptoms} onChange={e=>setFataSymptoms(e.target.value.toUpperCase())} placeholder="e.g. FEVER-LIKE SYMPTOMS"/></Field><Field label="Allergies to Medication"><input value={fataAllergies} onChange={e=>setFataAllergies(e.target.value.toUpperCase())} placeholder="NIL"/></Field></> : null}
          </div>
          {activeTab !== "fata-ration" ? <div className="form-section">
            <div className="section-label"><span>02</span>Cadet selection</div>
            {activeTab === "fata-sick" ? null : <div className="mode-grid">
              {([["inclusion","Selected Personnel","Only the cadets you select"],["exclusion","Everyone Except","All FATA cadets except those selected"],["entire","Entire Unit","All FATA cadets"],["single","Single Cadet","Select one FATA cadet"]] as const).map(([value,title,description])=><label key={value} className={"mode-option "+(fataMode===value ? "selected" : "")}><input type="radio" name="fata-selection-mode" checked={fataMode===value} onChange={()=>{setFataMode(value);if(value==="single")setFataSelected(ids=>ids.slice(0,1))}}/><span><strong>{title}</strong><small>{description}</small></span></label>)}
            </div>}
            {fataPickerNeeded ? <div className="personnel-picker">
              <div className="picker-label"><span>{activeTab === "fata-sick" || fataMode === "single" ? "Cadet" : "Cadets"}<b>{fataSelected.length} selected</b></span><div>{fataMode !== "single" && activeTab !== "fata-sick" && <button type="button" onClick={()=>setFataSelected(ids=>Array.from(new Set([...ids,...filteredFataPeople.map(p=>p.id)])))}>Select all shown</button>}<button type="button" onClick={()=>setFataSelected([])}>Clear</button></div></div>
              <div className="search-input"><Search size={16}/><input aria-label="Search FATA cadets" placeholder="Search by name, unit, or rank…" value={fataSearch} onChange={e=>setFataSearch(e.target.value)}/></div>
              <div className="personnel-list">{loading ? <div className="loading-rows">{[1,2,3].map(i=><div key={i} className="skeleton-row"/>)}</div> : loadError ? <div className="list-message">Unable to load personnel. <button type="button" onClick={()=>void refresh()}>Try again</button></div> : filteredFataPeople.length ? filteredFataPeople.map(p=><label className={"person-row "+(fataSelected.includes(p.id) ? "checked" : "")} key={p.id}><input type={fataMode === "single" || activeTab === "fata-sick" ? "radio" : "checkbox"} name={fataMode === "single" || activeTab === "fata-sick" ? "fata-single-cadet" : undefined} checked={fataSelected.includes(p.id)} onChange={()=>setFataSelected(ids=>fataMode === "single" || activeTab === "fata-sick" ? [p.id] : ids.includes(p.id) ? ids.filter(id=>id!==p.id) : [...ids,p.id])}/><span className="unit-number">{p.unit}</span><span className="rank">{p.rank}</span><span className="person-name">{p.name}</span></label>) : <div className="list-message">No FATA cadets match your search.</div>}</div>
              <div className="picker-footer"><Users size={13}/>{loading ? "Loading personnel…" : fataPeople.length+" FATA cadets in your unit"}<span>{fataIncludedPeople.length} included</span></div>
            </div> : <div className="list-message">All {fataPeople.length} FATA cadets are included.</div>}
          </div> : null}
        </section>
        <aside className="preview-column"><section className="panel preview-panel">
          <div className="preview-heading"><div><span className="eyebrow">YOUR MESSAGE</span><h2>FATA report preview</h2></div><span className="preview-status generated"><span/>Live preview</span></div>
          <pre className="generated-text">{activeTab === "fata-ration" ? fataRationPreview : activeTab === "fata-movement" ? fataMovementPreview : fataSickPreview}</pre>
          <div className="report-actions"><button className="btn primary" onClick={()=>void copy(activeTab === "fata-ration" ? fataRationPreview : activeTab === "fata-movement" ? fataMovementPreview : fataSickPreview)}><Copy size={15}/>Copy report</button></div>
          <div className="preview-bottom"><Shield size={14}/>Consistent reporting. Every movement.</div>
        </section></aside>
      </div> : activeTab === "faocc-general" ? <div className="report-grid">
        <section className="panel form-panel"><div className="panel-heading"><span className="section-icon"><FileText size={19}/></span><div><h2>General Questions</h2><p>Compose a general message for FAOCC.</p></div><span className="step-indicator">01 / 02</span></div>
          <div className="form-section"><div className="section-label"><span>01</span>Message details</div><Field label="Report template"><div className="input-icon template-select"><select value={faoccGeneralGreeting.startsWith('Good Morning') ? 'Morning' : faoccGeneralGreeting.startsWith('Good Afternoon') ? 'Afternoon' : 'Evening'} onChange={e=>setFaoccGeneralGreeting('Good '+e.target.value+' Trainers,')}><option value="Morning">Morning Report</option><option value="Afternoon">Afternoon Report</option><option value="Evening">Evening Report</option></select></div></Field><Field label="Greeting"><input value={faoccGeneralGreeting} onChange={e=>setFaoccGeneralGreeting(e.target.value)}/></Field><Field label="Middle content"><textarea rows={10} value={faoccGeneralContent} onChange={e=>setFaoccGeneralContent(e.target.value)} placeholder="Enter your message..."/></Field></div>
        </section><aside className="preview-column"><section className="panel preview-panel"><div className="preview-heading"><div><span className="eyebrow">YOUR MESSAGE</span><h2>General Questions preview</h2></div><span className="preview-status generated"><span/>Live preview</span></div><pre className="generated-text">{faoccGeneralGreeting.trim()+"\n\n"+(faoccGeneralContent || "[TEXT]")+"\n\nThank you Trainers."}</pre><div className="report-actions"><button className="btn primary" onClick={()=>void copy(faoccGeneralGreeting.trim()+"\n\n"+(faoccGeneralContent || "[TEXT]")+"\n\nThank you Trainers.")}><Copy size={15}/>Copy report</button></div><div className="preview-bottom"><Shield size={14}/>Consistent reporting. Every movement.</div></section></aside>
      </div> : activeTab === "fata-general-questions" ? <div className="report-grid">
        <section className="panel form-panel"><div className="panel-heading"><span className="section-icon"><FileText size={19}/></span><div><h2>General Questions</h2><p>Compose a general message for the FATA group.</p></div><span className="step-indicator">01 / 02</span></div>
          <div className="form-section"><div className="section-label"><span>01</span>Message details</div><Field label="Report template"><div className="input-icon template-select"><select value={fataGeneralGreeting.startsWith('Good Morning') ? 'Morning' : fataGeneralGreeting.startsWith('Good Afternoon') ? 'Afternoon' : 'Evening'} onChange={e=>setFataGeneralGreeting('Good '+e.target.value+' Sirs, Ma’am, and Trainers,')}><option value="Morning">Morning Report</option><option value="Afternoon">Afternoon Report</option><option value="Evening">Evening Report</option></select></div></Field><Field label="Greeting"><input value={fataGeneralGreeting} onChange={e=>setFataGeneralGreeting(e.target.value)}/></Field><Field label="Middle content"><textarea rows={10} value={fataGeneralContent} onChange={e=>setFataGeneralContent(e.target.value)} placeholder="Enter your message..."/></Field></div>
        </section><aside className="preview-column"><section className="panel preview-panel"><div className="preview-heading"><div><span className="eyebrow">YOUR MESSAGE</span><h2>General Questions preview</h2></div><span className="preview-status generated"><span/>Live preview</span></div><pre className="generated-text">{fataGeneralPreview}</pre><div className="report-actions"><button className="btn primary" onClick={()=>void copy(fataGeneralPreview)}><Copy size={15}/>Copy report</button></div><div className="preview-bottom"><Shield size={14}/>Consistent reporting. Every movement.</div></section></aside>
      </div> : activeTab === "fata-bibo-ic" ? <div className="report-grid">
        <section className="panel form-panel"><div className="panel-heading"><span className="section-icon"><Clock3 size={19}/></span><div><h2>BIBO (IC) Report</h2><p>Record FATA booking-in strength and cadets not present in camp.</p></div><span className="step-indicator">01 / 02</span></div>
          <div className="form-section"><div className="section-label"><span>01</span>Report details</div><Field label="Report template"><div className="input-icon template-select"><select value={fataBiboGreeting.startsWith('Good Morning') ? 'Morning' : fataBiboGreeting.startsWith('Good Afternoon') ? 'Afternoon' : 'Evening'} onChange={e=>setFataBiboGreeting('Good '+e.target.value+' Sirs, Ma’am, and Trainers,')}><option value="Morning">Morning Report</option><option value="Afternoon">Afternoon Report</option><option value="Evening">Evening Report</option></select></div></Field><Field label="Greeting"><input value={fataBiboGreeting} onChange={e=>setFataBiboGreeting(e.target.value)}/></Field><div className="two-col"><Field label="Current Strength"><input type="number" min="0" value={fataBiboPresent} onChange={e=>setFataBiboPresent(e.target.value)}/></Field><Field label="Total Strength"><input type="number" min="0" value={fataBiboTotal} onChange={e=>setFataBiboTotal(e.target.value)}/></Field></div><Field label="Booking-in time"><div className="time-row"><div className="input-icon"><Clock3 size={16}/><input inputMode="numeric" maxLength={4} placeholder="e.g. 2120" value={fataBiboTime} onChange={e=>{const value=e.target.value.replace(/\D/g,'').slice(0,4);setFataBiboTime(value);setFataBiboGreeting(makeGreeting('Sirs, Ma’am, and Trainers',value))}}/><span className="input-suffix">HRS</span></div><button type="button" className="btn subtle" onClick={()=>{const n=new Date();setFataBiboTime(String(n.getHours()).padStart(2,'0')+String(n.getMinutes()).padStart(2,'0'));setFataBiboGreeting(makeGreeting('Sirs, Ma’am, and Trainers'))}}>Use current time</button></div></Field></div>
          <div className="form-section"><div className="picker-label"><span>Not Present in Camp<b>{fataBiboAbsences.length} listed</b></span><button type="button" onClick={()=>setFataBiboAbsences(items=>[...items,{name:'',reason:'',startDate:'',endDate:''}])}>+ Add cadet</button></div><div className="personnel-picker"><div className="personnel-list" style={{maxHeight:'none'}}>{fataBiboAbsences.map((item,index)=><div className="person-row" key={index} style={{display:'block'}}><div className="two-col"><Field label="Cadet"><select value={item.name} onChange={e=>setFataBiboAbsences(items=>items.map((entry,i)=>i===index?{...entry,name:e.target.value}:entry))}><option value="">Select FATA cadet</option>{fataPeople.map(p=>{const name=p.unit+' '+p.rank+' '+p.name;return <option key={p.id} value={name}>{name}</option>})}</select></Field><Field label="Reason"><input value={item.reason} placeholder="e.g. 2 DAYS MC" onChange={e=>setFataBiboAbsences(items=>items.map((entry,i)=>i===index?{...entry,reason:e.target.value}:entry))}/></Field></div><div className="picker-label"><span>Date range</span><button type="button" onClick={()=>setFataBiboAbsences(items=>items.filter((_,i)=>i!==index))}>Remove</button></div><div className="two-col"><Field label="Start date"><input type="date" value={item.startDate} onChange={e=>setFataBiboAbsences(items=>items.map((entry,i)=>i===index?{...entry,startDate:e.target.value}:entry))}/></Field><Field label="End date"><input type="date" min={item.startDate||undefined} value={item.endDate} onChange={e=>setFataBiboAbsences(items=>items.map((entry,i)=>i===index?{...entry,endDate:e.target.value}:entry))}/></Field></div></div>)}</div></div></div>
        </section><aside className="preview-column"><section className="panel preview-panel"><div className="preview-heading"><div><span className="eyebrow">YOUR MESSAGE</span><h2>BIBO (IC) Report preview</h2></div><span className="preview-status generated"><span/>Live preview</span></div><pre className="generated-text">{fataBiboPreview}</pre><div className="report-actions"><button className="btn primary" onClick={()=>void copy(fataBiboPreview)}><Copy size={15}/>Copy report</button></div><div className="preview-bottom"><Shield size={14}/>Consistent reporting. Every movement.</div></section></aside>
      </div> : (activeTab === "paradestate" || activeTab === "fata-paradestate") ? <div className="report-grid">
        <section className="panel form-panel">
          <div className="panel-heading"><span className="section-icon"><FileText size={19}/></span><div><h2>Parade State</h2><p>{activeTab === "fata-paradestate" ? "Update the FATA parade state." : "Update strengths and personnel details for the daily FAOCC parade state."}</p></div><span className="step-indicator">01 / 02</span></div>
          {activeTab === "fata-paradestate" ? <>
            <div className="form-section"><div className="section-label"><span>01</span>Report details</div><Field label="Report template"><div className="input-icon template-select"><select value={fataParadeGreeting.startsWith('Good Morning') ? 'Morning' : fataParadeGreeting.startsWith('Good Afternoon') ? 'Afternoon' : 'Evening'} onChange={e=>setFataParadeGreeting('Good '+e.target.value+' Sirs, Ma’am, and Trainers,')}><option value="Morning">Morning Report</option><option value="Afternoon">Afternoon Report</option><option value="Evening">Evening Report</option></select></div></Field><Field label="Greeting"><input value={fataParadeGreeting} onChange={e=>setFataParadeGreeting(e.target.value)}/></Field><Field label="Date"><input type="date" value={fataParadeDate} onChange={e=>setFataParadeDate(e.target.value)}/></Field><div className="two-col"><Field label="Total Strength"><input inputMode="numeric" value={fataParadeTotal} onChange={e=>setFataParadeTotal(e.target.value)}/></Field><Field label="Current Strength"><input inputMode="numeric" value={fataParadeCurrent} onChange={e=>setFataParadeCurrent(e.target.value)}/></Field></div></div>
            <div className="form-section"><div className="section-label"><span>02</span>Personnel details</div><div className="parade-entry-grid">{fataParadeSections.map((section,index)=>{const draft=fataParadeDrafts[section]||emptyParadeDraft();return <div className="parade-entry-card" key={section}><div className="section-label"><span>{String(index+1).padStart(2,"0")}</span>{section}</div><form className="person-form" onSubmit={e=>{e.preventDefault();addFataParadeEntry(section)}}><Field label="Cadet Selection"><select value={draft.cadet} onChange={e=>setFataParadeDrafts(current=>({...current,[section]:{...(current[section]||emptyParadeDraft()),cadet:e.target.value}}))}><option value="">Choose a FATA cadet</option>{fataPeople.map(person=>{const label=person.unit+' '+person.rank+' '+person.name;return <option key={person.id} value={label}>{label}</option>})}</select></Field><Field label="Description"><textarea rows={2} value={draft.description} onChange={e=>setFataParadeDrafts(current=>({...current,[section]:{...(current[section]||emptyParadeDraft()),description:e.target.value}}))} placeholder="Enter description..."/></Field>{section === "Punishments" ? <Field label="Date"><input type="text" value={draft.startDate} onChange={e=>setFataParadeDrafts(current=>({...current,[section]:{...(current[section]||emptyParadeDraft()),startDate:e.target.value,endDate:""}}))} placeholder="Enter date(s), e.g. 241226, 271226"/></Field> : <div className="two-col"><Field label={section === "Statuses" ? "Start Date (optional)" : "Start Date"}><input type="date" value={draft.startDate} onChange={e=>setFataParadeDrafts(current=>({...current,[section]:{...(current[section]||emptyParadeDraft()),startDate:e.target.value}}))}/></Field><Field label={section === "Statuses" ? "End Date (optional)" : "End Date"}><input type="date" value={draft.endDate} min={draft.startDate||undefined} onChange={e=>setFataParadeDrafts(current=>({...current,[section]:{...(current[section]||emptyParadeDraft()),endDate:e.target.value}}))}/></Field></div>}<div className="cadet-form-actions"><button className="btn primary" type="submit">Add {section.toLowerCase()}</button></div></form><div className="parade-entry-list">{(activeFataParadeEntries[section]||[]).map((entry,index)=><div className="parade-entry-item" key={index}><pre>{formatParadeEntry(entry)}</pre><button type="button" className="btn subtle" onClick={()=>removeFataParadeEntry(section,entry)}>Remove</button></div>)}</div></div>})}</div></div>
          </> : <>
            <div className="form-section">
             <div className="section-label"><span>01</span>Report details</div>
             <Field label="Report template"><div className="input-icon template-select"><select value={paradeGreeting.startsWith("Good Morning") ? "Morning" : paradeGreeting.startsWith("Good Afternoon") ? "Afternoon" : "Evening"} onChange={e=>setParadeGreeting("Good "+e.target.value+" Trainers,")}><option value="Morning">Morning Report</option><option value="Afternoon">Afternoon Report</option><option value="Evening">Evening Report</option></select></div></Field>
              <Field label="Greeting"><input value={paradeGreeting} onChange={e=>setParadeGreeting(e.target.value)}/></Field>
             <div className="two-col">
               <Field label="CAA Date"><input type="date" value={paradeDate} onChange={e=>setParadeDate(e.target.value)}/></Field>
               <div className="time-row">
                 <Field label="CAA Time"><input type="time" value={paradeTime} onChange={e=>setParadeTime(e.target.value)}/></Field>
                 <button type="button" className="btn subtle" onClick={setParadeCurrentTime}>Select current time</button>
               </div>
             </div>
             <div className="section-label">Strength</div>
             <div className="cadet-form-grid">{[['Strength','totalCurrent','totalTotal'],['FA Strength','faCurrent','faTotal'],['LSN Strength','liaisonCurrent','liaisonTotal'],['FATA Strength','fataCurrent','fataTotal'],['MORTAR Strength','mortarCurrent','mortarTotal'],['Attached Strength (if any)','attachedCurrent','attachedTotal']].map(([label,currentKey,totalKey])=><div className="two-col" key={currentKey}><Field label={`Total ${label}`}><input inputMode="numeric" value={paradeStrengths[totalKey as keyof typeof paradeStrengths]} onChange={e=>setParadeStrengths((v: typeof paradeStrengths)=>({...v,[totalKey]:e.target.value}))}/></Field><Field label={`Current ${label}`}><input inputMode="numeric" value={paradeStrengths[currentKey as keyof typeof paradeStrengths]} onChange={e=>setParadeStrengths((v: typeof paradeStrengths)=>({...v,[currentKey]:e.target.value}))}/></Field></div>)}</div>
           </div>
           <div className="form-section"><div className="section-label"><span>02</span>Personnel details</div><div className="parade-entry-grid">{paradeSections.map((section,index)=>{const draft=paradeDrafts[section]||emptyParadeDraft();return <div className="parade-entry-card" key={section}><div className="section-label"><span>{String(index+1).padStart(2,"0")}</span>{section}</div><form className="person-form" onSubmit={e=>{e.preventDefault();addParadeEntry(section)}}><Field label="Cadet Selection"><select value={draft.cadet} onChange={e=>setParadeDrafts(current=>({...current,[section]:{...(current[section]||emptyParadeDraft()),cadet:e.target.value}}))}><option value="">Choose a cadet</option>{orderedPeople.map(person=>{const label=person.unit+' '+person.rank+' '+person.name;return <option key={person.id} value={label}>{label}</option>})}</select></Field><Field label="Description"><textarea rows={2} value={draft.description} onChange={e=>setParadeDrafts(current=>({...current,[section]:{...(current[section]||emptyParadeDraft()),description:e.target.value}}))} placeholder="Enter description..."/></Field>{section === "Punishments" ? <Field label="Date"><input type="text" value={draft.startDate} onChange={e=>setParadeDrafts(current=>({...current,[section]:{...(current[section]||emptyParadeDraft()),startDate:e.target.value,endDate:""}}))} placeholder="Enter date(s), e.g. 241226, 271226"/></Field> : section === "Appointments" ? <Field label="Date"><input type="date" value={draft.startDate} onChange={e=>setParadeDrafts(current=>({...current,[section]:{...(current[section]||emptyParadeDraft()),startDate:e.target.value,endDate:e.target.value}}))}/></Field> : <div className="two-col"><Field label={section === "Statuses" ? "Start Date (optional)" : "Start Date"}><input type="date" value={draft.startDate} onChange={e=>setParadeDrafts(current=>({...current,[section]:{...(current[section]||emptyParadeDraft()),startDate:e.target.value}}))}/></Field><Field label={section === "Statuses" ? "End Date (optional)" : "End Date"}><input type="date" value={draft.endDate} min={draft.startDate||undefined} onChange={e=>setParadeDrafts(current=>({...current,[section]:{...(current[section]||emptyParadeDraft()),endDate:e.target.value}}))}/></Field></div>}<div className="cadet-form-actions">{section === "Appointments" ? <button className="btn primary" type="button" onClick={()=>addParadeEntry(section)}>Add appointment</button> : <button className="btn primary" type="submit">Add {section.toLowerCase()}</button>}</div></form><div className="parade-entry-list">{(activeParadeEntries[section]||[]).map((entry,index)=><div className="parade-entry-item" key={index}><pre>{formatParadeEntry(entry)}</pre><button type="button" className="btn subtle" onClick={()=>removeParadeEntry(section,entry)}>Remove</button></div>)}</div></div>})}</div></div>
          </>}
        </section>
        <aside className="preview-column"><section className="panel preview-panel"><div className="preview-heading"><div><span className="eyebrow">YOUR MESSAGE</span><h2>Parade State preview</h2></div><span className="preview-status generated"><span/>Live preview</span></div><pre className="generated-text">{activeTab === "fata-paradestate" ? fataParadeStatePreview : paradeStatePreview}</pre><div className="report-actions"><button className="btn primary" onClick={()=>void copy(activeTab === "fata-paradestate" ? fataParadeStatePreview : paradeStatePreview)}><Copy size={15}/>Copy report</button></div><div className="preview-bottom"><Shield size={14}/>Consistent reporting. Every movement.</div></section></aside>
      </div> : activeTab === "cadetlist" ? <section className="panel management-panel">
        <div className="management-heading"><div><h2>Cadet List</h2><p>Manage the shared personnel list used by all report tabs. Changes are saved in this browser.</p></div><span className="step-indicator">{people.length} CADETS</span></div>
        <div className="management-search"><div className="search-input"><Search size={16}/><input placeholder="Search by ID, name or rank…" value={cadetSearch} onChange={e => setCadetSearch(e.target.value)}/></div></div>
        <form className="person-form cadet-editor" onSubmit={e => { e.preventDefault(); const unit=cadetUnit.trim().toUpperCase(); const name=cadetName.trim().toUpperCase(); if(!unit || !name) return; if(editingCadet){setPeople(ps=>ps.map(p=>p.id===editingCadet?{...p,unit,rank:cadetRank,name,platoon:Number(cadetPlatoon)}:p));} else {if(people.some(p=>p.unit.toLowerCase()===unit.toLowerCase())){toast.error('That cadet ID is already in use');return;} setPeople(ps=>[...ps,{id:String(Math.max(0,...ps.map(p=>Number(p.id)||0))+1),unit,rank:cadetRank,name,platoon:Number(cadetPlatoon)}]);} setCadetUnit('');setCadetName('');setCadetRank('OCT');setCadetPlatoon('1');setEditingCadet('');toast.success(editingCadet?'Cadet updated':'Cadet added'); }}>
          <div className="section-label"><span>{editingCadet?'EDIT':'ADD'}</span>{editingCadet?'Edit cadet':'Add a cadet'}</div>
          <div className="cadet-form-grid"><Field label="Cadet ID"><input required value={cadetUnit} onChange={e=>setCadetUnit(e.target.value.toUpperCase())} placeholder="e.g. FA109"/></Field><Field label="Rank"><select value={cadetRank} onChange={e=>setCadetRank(e.target.value)}><option>OCT</option><option>LTA</option><option>2LT</option><option> CPT</option></select></Field><Field label="Name"><input required value={cadetName} onChange={e=>setCadetName(e.target.value)} placeholder="Full name"/></Field><Field label="Platoon"><select value={cadetPlatoon} onChange={e=>setCadetPlatoon(e.target.value)}><option value="1">Platoon 1</option><option value="2">Platoon 2</option></select></Field></div>
          <div className="cadet-form-actions"><button className="btn primary" type="submit">{editingCadet?'Save changes':'Add cadet'}</button>{editingCadet && <button type="button" className="btn" onClick={()=>{setEditingCadet('');setCadetUnit('');setCadetName('');}}>Cancel</button>}</div>
        </form>
        <div className="table-scroll"><table><thead><tr><th>CADET ID</th><th>RANK</th><th>NAME</th><th>PLATOON</th><th>ACTIONS</th></tr></thead><tbody>{people.filter(p=>(p.unit+' '+p.rank+' '+p.name).toLowerCase().includes(cadetSearch.toLowerCase())).sort((a,b)=>a.unit.localeCompare(b.unit,undefined,{numeric:true})).map(p=><tr key={p.id}><td><span className="unit-number">{p.unit}</span></td><td>{p.rank}</td><td className="roster-name">{p.name}</td><td><span className="platoon-badge">{p.platoon}</span></td><td><div className="row-actions"><button type="button" title="Edit cadet" aria-label={'Edit '+p.name} onClick={()=>{setEditingCadet(p.id);setCadetUnit(p.unit);setCadetRank(p.rank);setCadetName(p.name);setCadetPlatoon(String(p.platoon));}}>Edit</button><button type="button" title="Remove cadet" aria-label={'Remove '+p.name} onClick={()=>{if(window.confirm('Remove '+p.name+' from the cadet list?')){setPeople(ps=>ps.filter(x=>x.id!==p.id));if(editingCadet===p.id)setEditingCadet('');}}}>Remove</button></div></td></tr>)}</tbody></table></div>
        <div className="table-footer">Showing {people.filter(p=>(p.unit+' '+p.rank+' '+p.name).toLowerCase().includes(cadetSearch.toLowerCase())).length} of {people.length} cadets. Updates are reflected across all report selectors.</div>
      </section> : activeTab === "reportsick" ? <div className="report-grid">
        <section className="panel form-panel">
          <div className="panel-heading"><span className="section-icon"><FileText size={19}/></span><div><h2>Report Sick</h2><p>Prepare an RSI or RSO request for trainers.</p></div><span className="step-indicator">01 / 02</span></div>
          <div className="form-section">
            <div className="section-label"><span>01</span>Report details</div>
            <div className="two-col sick-template-type">
              <Field label="Report template"><div><select value={sickTemplate} onChange={e => { setSickTemplate(e.target.value); setSickGreeting(`Good ${e.target.value} ${workspaceSection === "fata" ? "Sirs, Ma’am, and Trainers" : "Trainers"},`) }}>{['Morning','Afternoon','Evening'].map(t => <option key={t} value={t}>{t} Report</option>)}</select></div></Field>
              <Field label="RSI / RSO"><select value={sickType} onChange={e => setSickType(e.target.value as 'RSI' | 'RSO')}><option value="RSI">RSI — Report Sick Inside</option><option value="RSO">RSO — Report Sick Outside</option></select></Field>
            </div>
          </div>
          <div className="form-section">
            <div className="section-label"><span>02</span>Cadet details</div>
            <div className="personnel-picker sick-personnel-picker">
              <div className="picker-label"><span>Cadet selection<b>{sickSelected ? '1 selected' : 'None selected'}</b></span><button type="button" onClick={() => setSickSelected('')}>Clear</button></div>
              <div className="search-input"><Search size={16}/><input aria-label="Search cadet for report sick" placeholder="Search by name, unit, or rank…" value={sickSearch} onChange={e => setSickSearch(e.target.value)}/></div>
              <div className="personnel-list">{loading ? <div className="loading-rows">{[1,2,3].map(i => <div key={i} className="skeleton-row"/>)}</div> : loadError ? <div className="list-message">Unable to load personnel. <button type="button" onClick={() => void refresh()}>Try again</button></div> : selectorPeople.filter(p => (p.unit+" "+p.rank+" "+p.name).toLowerCase().includes(sickSearch.toLowerCase())).length ? selectorPeople.filter(p => (p.unit+" "+p.rank+" "+p.name).toLowerCase().includes(sickSearch.toLowerCase())).map(p => <label className={"person-row "+(sickSelected === p.id ? "checked" : "")} key={p.id}><input type="radio" name="sick-cadet" checked={sickSelected === p.id} onChange={() => setSickSelected(p.id)}/><span className="unit-number">{p.unit}</span><span className="rank">{p.rank}</span><span className="person-name">{p.name}</span></label>) : <div className="list-message">{people.length ? 'No personnel match your search.' : 'No personnel found in the fixed roster.'}</div>}</div>
              <div className="picker-footer"><Users size={13}/>{loading ? 'Loading personnel…' : selectorPeople.length+" personnel in your unit"}<span>{sickSelected ? '1 selected' : '0 selected'}</span></div>
            </div>
            <Field label="NRIC"><input value={sickNric} onChange={e => setSickNric(e.target.value.toUpperCase())} placeholder="e.g. T1234567A"/></Field>
            <Field label="Symptoms"><textarea rows={3} value={sickSymptoms} onChange={e => setSickSymptoms(e.target.value)} placeholder="Describe the symptoms"/></Field>
            <Field label="Further elaboration of symptoms"><textarea rows={3} value={sickSymptomDetails} onChange={e => setSickSymptomDetails(e.target.value)} placeholder="Provide additional details about the symptoms"/></Field>
            <Field label="Allergies to Medication"><input value={sickAllergies} onChange={e => setSickAllergies(e.target.value)} placeholder="Enter allergies or NIL"/></Field>
          </div>
        </section>
        <aside className="preview-column"><section className="panel preview-panel">
          <div className="preview-heading"><div><span className="eyebrow">YOUR MESSAGE</span><h2>Report sick preview</h2></div><span className="preview-status generated"><span/>Live preview</span></div>
          <pre className="generated-text">{sickPreview}</pre>
          <div className="report-actions"><button className="btn primary" onClick={() => void copy(sickPreview)}><Copy size={15}/>Copy report</button></div>
          <div className="preview-bottom"><Shield size={14}/>Consistent reporting. Every movement.</div>
        </section><div className="tip-card"><span className="tip-icon"><Info size={18}/></span><div><h3>A quick tip</h3><p>RSI is for reporting sick inside camp. RSO includes NRIC, symptoms, and medication allergy details.</p></div></div></aside>
      </div> : (activeTab === "sickupdate" || activeTab === "fata-sickupdate") ? <div className="report-grid">
        <section className="panel form-panel">
          <div className="panel-heading"><span className="section-icon"><FileText size={19}/></span><div><h2>Sick Update</h2><p>Record a cadet's medical visit, status and medication.</p></div><span className="step-indicator">01 / 02</span></div>
          <div className="form-section">
            <div className="section-label"><span>01</span>Medical visit details</div>
            <div className="two-col">
              <Field label="Report template"><select value={sickUpdateTemplate} onChange={e => { setSickUpdateTemplate(e.target.value); setSickUpdateGreeting(`Good ${e.target.value} ${workspaceSection === "fata" ? "Sirs, Ma’am, and Trainers" : "Trainers"},`) }}>{['Morning','Afternoon','Evening'].map(t => <option key={t} value={t}>{t} Report</option>)}</select></Field>
              <Field label="Greeting"><input value={sickUpdateGreeting} maxLength={200} onChange={e => setSickUpdateGreeting(e.target.value)}/></Field>
            </div>
            <div className="personnel-picker sick-personnel-picker">
              <div className="picker-label"><span>Cadet selection<b>{sickUpdateSelected ? '1 selected' : 'None selected'}</b></span><button type="button" onClick={() => setSickUpdateSelected('')}>Clear</button></div>
              <div className="search-input"><Search size={16}/><input aria-label="Search cadet for sick update" placeholder="Search by name, unit, or rank…" value={sickUpdateSearch} onChange={e => setSickUpdateSearch(e.target.value)}/></div>
              <div className="personnel-list">{loading ? <div className="loading-rows">{[1,2,3].map(i => <div key={i} className="skeleton-row"/> )}</div> : loadError ? <div className="list-message">Unable to load personnel. <button type="button" onClick={() => void refresh()}>Try again</button></div> : selectorPeople.filter(p => `${p.unit} ${p.rank} ${p.name}`.toLowerCase().includes(sickUpdateSearch.toLowerCase())).length ? selectorPeople.filter(p => `${p.unit} ${p.rank} ${p.name}`.toLowerCase().includes(sickUpdateSearch.toLowerCase())).map(p => <label className={`person-row ${sickUpdateSelected === p.id ? 'checked' : ''}`} key={p.id}><input type="radio" name="sick-update-cadet" checked={sickUpdateSelected === p.id} onChange={() => setSickUpdateSelected(p.id)}/><span className="unit-number">{p.unit}</span><span className="rank">{p.rank}</span><span className="person-name">{p.name}</span></label>) : <div className="list-message">{people.length ? 'No personnel match your search.' : 'No personnel found in the fixed roster.'}</div>}</div>
              <div className="picker-footer"><Users size={13}/>{loading ? 'Loading personnel…' : `${selectorPeople.length} personnel in your unit`}<span>{sickUpdateSelected ? '1 selected' : '0 selected'}</span></div>
            </div>
            <div className="two-col sick-update-visit-fields">
              <Field label="Date"><input type="date" value={sickUpdateDate} onChange={e => setSickUpdateDate(e.target.value)}/></Field>
              <Field label="Time"><div className="time-row"><input inputMode="numeric" maxLength={4} placeholder="e.g. 0940" value={sickUpdateTime} onChange={e => setSickUpdateTime(e.target.value.replace(/\D/g,'').slice(0,4))}/><button type="button" className="btn subtle" onClick={() => { const n = new Date(); setSickUpdateTime(String(n.getHours()).padStart(2,'0')+String(n.getMinutes()).padStart(2,'0')) }}>Use current time</button></div></Field>
            </div>
            <Field label="Reason / Injury"><input value={sickUpdateReason} onChange={e => setSickUpdateReason(e.target.value)} placeholder="e.g. Sprained shoulder"/></Field>
            <Field label="Medical Centre"><input value={sickUpdateLocation} onChange={e => setSickUpdateLocation(e.target.value)} placeholder="e.g. KHATIB MEDICAL CENTRE"/></Field>
          </div>
          <div className="form-section">
            <div className="section-label"><span>02</span>Status & medication</div>
            <Field label="Status (e.g. 3D MC 171226 - 191226)"><input value={sickUpdateStatus} onChange={e => setSickUpdateStatus(e.target.value)} placeholder="Manually enter a status"/></Field>
            <div className="sick-status-builder">
              <div className="section-label"><span>Structured status</span></div>
              <div className="sick-status-fields">
                <Field label="No. of days"><select value={sickStatusDays} onChange={e => setSickStatusDays(e.target.value)}><option value="">Select days</option>{['1D','2D','3D','4D','5D','6D','7D'].map(day => <option key={day} value={day}>{day}</option>)}</select></Field>
                <Field label="Status type"><select value={sickStatusType} onChange={e => setSickStatusType(e.target.value)}><option value="">Select status</option>{sickStatusPresets.map(status => <option key={status} value={status}>{status}</option>)}</select></Field>
                <Field label="Start date"><input type="date" value={sickStatusStart} onChange={e => setSickStatusStart(e.target.value)}/></Field>
                <Field label="End date (calculated)"><input type="date" value={sickStatusEnd} readOnly/></Field>
              </div>
            </div>
            <div className="field">
              <span>Medication</span>
              <div className="medication-inputs">{sickUpdateMedications.map((medication, index) => <div className="medication-row" key={index}>{sickUpdateMedications.length > 1 && <button type="button" className="remove-medication" aria-label={`Remove medication ${index+1}`} title="Remove medication" onClick={() => setSickUpdateMedications(items => items.filter((_, i) => i !== index))}><X size={13}/></button>}<input aria-label={`Medication ${index+1}`} value={medication} onChange={e => setSickUpdateMedications(items => items.map((item, i) => i === index ? e.target.value : item))} placeholder={`Medication ${index+1}`}/></div>)}</div>
              <button type="button" className="btn subtle add-medication" onClick={() => setSickUpdateMedications(items => [...items, ''])}>+ Add medication</button>
            </div>
          </div>
        </section>
        <aside className="preview-column"><section className="panel preview-panel">
          <div className="preview-heading"><div><span className="eyebrow">YOUR MESSAGE</span><h2>Sick update preview</h2></div><span className="preview-status generated"><span/>Live preview</span></div>
          <pre className="generated-text">{sickUpdatePreview}</pre>
          <div className="report-actions"><button className="btn primary" onClick={() => void copy(sickUpdatePreview)}><Copy size={15}/>Copy report</button></div>
          <div className="preview-bottom"><Shield size={14}/>Consistent reporting. Every movement.</div>
        </section><div className="tip-card"><span className="tip-icon"><Info size={18}/></span><div><h3>A quick tip</h3><p>Choose a preset status or type a custom one. Add as many medication entries as needed.</p></div></div></aside>
      </div> : (activeTab === "appointment" || activeTab === "fata-appointment") ? <div className="report-grid">
        <section className="panel form-panel">
          <div className="panel-heading"><span className="section-icon"><FileText size={19}/></span><div><h2>Requesting for Appointments</h2><p>Prepare an appointment approval request for trainers.</p></div><span className="step-indicator">01 / 02</span></div>
          <div className="form-section">
            <div className="section-label"><span>01</span>Appointment details</div>
            <Field label="Report template"><div className="input-icon template-select"><select value={appointmentTemplate} onChange={e => { setAppointmentTemplate(e.target.value); setAppointmentGreeting("Good " + e.target.value + " " + (workspaceSection === "fata" ? "Sirs, Ma’am, and Trainers" : "Trainers") + ",") }}>{['Morning','Afternoon','Evening'].map(t => <option key={t} value={t}>{t} Report</option>)}</select></div></Field>
            <Field label="Greeting"><input value={appointmentGreeting} maxLength={200} onChange={e => setAppointmentGreeting(e.target.value)}/></Field>
            <Field label="Appointment date"><input type="date" value={appointmentDate} onChange={e => { const value=e.target.value; setAppointmentDate(value); const now=new Date(); const today=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`; if(value && value < today) toast.error("Appointment date has already passed. Please choose today or a future date.") }}/></Field>
            <Field label="Appointment time"><div className="input-icon"><Clock3 size={16}/><input inputMode="numeric" maxLength={4} placeholder="e.g. 1430" value={appointmentTime} onChange={e => setAppointmentTime(e.target.value.replace(/\D/g,''))}/><span className="input-suffix">HRS</span></div></Field>
            <Field label="Location of Appointment"><input value={appointmentLocation} onChange={e => setAppointmentLocation(e.target.value)} placeholder="Enter location of appointment"/></Field>
            <Field label="NRIC No. (T1234567A)"><input value={appointmentReference} onChange={e => setAppointmentReference(e.target.value)} placeholder="Enter NRIC number"/></Field>
          </div>
          <div className="form-section">
            <div className="section-label"><span>02</span>Cadet selection</div>
            <div className="personnel-picker">
              <div className="picker-label"><span>Cadet requesting appointment<b>{appointmentSelected ? '1 selected' : 'None selected'}</b></span><button type="button" onClick={() => setAppointmentSelected('')}>Clear</button></div>
              <div className="search-input"><Search size={16}/><input aria-label="Search cadet for appointment" placeholder="Search by name, unit, or rank…" value={appointmentSearch} onChange={e => setAppointmentSearch(e.target.value)}/></div>
              <div className="personnel-list">{loading ? <div className="loading-rows">{[1,2,3].map(i => <div key={i} className="skeleton-row"/>)}</div> : loadError ? <div className="list-message">Unable to load personnel. <button type="button" onClick={() => void refresh()}>Try again</button></div> : selectorPeople.filter(p => (p.unit+" "+p.rank+" "+p.name).toLowerCase().includes(appointmentSearch.toLowerCase())).length ? selectorPeople.filter(p => (p.unit+" "+p.rank+" "+p.name).toLowerCase().includes(appointmentSearch.toLowerCase())).map(p => <label className={"person-row "+(appointmentSelected === p.id ? "checked" : "")} key={p.id} onClick={() => setAppointmentSelected(p.id)}><input type="radio" name="appointment-cadet" checked={appointmentSelected === p.id} onChange={() => setAppointmentSelected(p.id)}/><span className="unit-number">{p.unit}</span><span className="rank">{p.rank}</span><span className="person-name">{p.name}</span></label>) : <div className="list-message">{people.length ? 'No personnel match your search.' : 'No personnel found in the fixed roster.'}</div>}</div>
              <div className="picker-footer"><Users size={13}/>{loading ? 'Loading personnel…' : people.length+" personnel in your unit"}<span>{appointmentSelected ? '1 selected' : '0 selected'}</span></div>
            </div>
            
          </div>
        </section>
        <aside className="preview-column"><section className="panel preview-panel">
          <div className="preview-heading"><div><span className="eyebrow">YOUR MESSAGE</span><h2>Appointment preview</h2></div><span className="preview-status generated"><span/>Live preview</span></div>
          <><pre className="generated-text">{appointmentPreview}</pre><div className="report-actions"><button className="btn primary" onClick={() => void copy(appointmentPreview)}><Copy size={15}/>Copy appointment request</button></div></>
          <div className="preview-bottom"><Shield size={14}/>Consistent reporting. Every movement.</div>
        </section><div className="tip-card"><span className="tip-icon"><Info size={18}/></span><div><h3>A quick tip</h3><p>The cadet name is taken directly from the personnel namelist. Enter the reference number and appointment location in the two text fields.</p></div></div></aside>
      </div> : (activeTab === "bookinout" || activeTab === "fata-bookout") ? <div className="report-grid">
        <section className="panel form-panel">
          <div className="panel-heading"><span className="section-icon"><Clock3 size={19}/></span><div><h2>Book in and out reports</h2><p>Generate camp booking status messages for trainers.</p></div><span className="step-indicator">01 / 02</span></div>
          <div className="form-section">
            <div className="section-label"><span>01</span>Report details</div>
            <Field label="Report type"><select value={bookType} onChange={e => { setBookType(e.target.value as 'in' | 'out'); setBookLocation(e.target.value === 'in' ? (workspaceSection === 'fata' ? '24SA' : 'AI BUILDING') : 'KHATIB CAMP MAIN GATE') }}><option value="in">Book in report</option><option value="out">Book out report</option></select></Field>
            <Field label="Report template"><div className="input-icon template-select"><select value={bookTemplate} onChange={e => { setBookTemplate(e.target.value); setBookGreeting(`Good ${e.target.value} ${workspaceSection === "fata" ? "Sirs, Ma’am, and Trainers" : "Trainers"},`) }}>{['Morning','Afternoon','Evening'].map(t => <option key={t} value={t}>{t} Report</option>)}</select></div></Field>
            <Field label="Time"><div className="time-row book-time-row"><div className="input-icon"><Clock3 size={16}/><input className="book-time-input" inputMode="numeric" maxLength={4} placeholder="e.g. 1843" value={bookTime} onChange={e => setBookTime(e.target.value.slice(0,4))}/><span className="input-suffix">HRS</span></div><button type="button" className="btn subtle" onClick={() => { const now = new Date(); setBookTime(now.toTimeString().slice(0,5).split(":").join("")); }}>Use current time</button></div></Field>
            <Field label="Greeting"><input value={bookGreeting} maxLength={200} onChange={e => setBookGreeting(e.target.value)}/></Field>
            <Field label={bookType === 'in' ? 'Reached location' : 'Departure location'}><input list="locations" value={bookLocation} onChange={e => setBookLocation(e.target.value.toUpperCase())} placeholder={bookType === 'in' ? 'e.g. AI BUILDING' : 'e.g. KHATIB CAMP MAIN GATE'}/></Field>
          </div>
          <div className="form-section">
            <div className="section-label"><span>02</span>Cadet selection</div>
            <div className="mode-grid">
              <label className={`mode-option ${bookSelectionMode === 'single' ? 'selected' : ''}`}><input type="radio" name="book-selection-mode" checked={bookSelectionMode === 'single'} onChange={() => { setBookSelectionMode('single'); setBookSelected(ids => ids.slice(0, 1)) }}/><span><strong>Single Cadet</strong><small>Generate a report for one cadet</small></span></label>
              <label className={`mode-option ${bookSelectionMode === 'multiple' ? 'selected' : ''}`}><input type="radio" name="book-selection-mode" checked={bookSelectionMode === 'multiple'} onChange={() => setBookSelectionMode('multiple')}/><span><strong>Multiple Cadets</strong><small>Generate a report for several cadets</small></span></label>
            </div>
            <div className="personnel-picker">
              <div className="picker-label"><span>{bookSelectionMode === 'single' ? 'Cadet' : 'Cadets'}<b>{`${bookSelected.length} selected`}</b></span><div>{bookSelectionMode === 'multiple' && <button type="button" onClick={() => setBookSelected(ids => Array.from(new Set([...ids, ...selectorPeople.filter(p => `${p.unit} ${p.rank} ${p.name}`.toLowerCase().includes(bookSearch.toLowerCase())).map(p => p.id)])))}>Select all shown</button>}<button type="button" onClick={() => setBookSelected([])}>Clear</button></div></div>
              <div className="search-input"><Search size={16}/><input aria-label="Search cadet" placeholder="Search by name, unit, or rank…" value={bookSearch} onChange={e => setBookSearch(e.target.value)}/></div>
              <div className="personnel-list">{loading ? <div className="loading-rows">{[1,2,3].map(i => <div key={i} className="skeleton-row"/>)}</div> : loadError ? <div className="list-message">Unable to load personnel. <button type="button" onClick={() => void refresh()}>Try again</button></div> : selectorPeople.filter(p => `${p.unit} ${p.rank} ${p.name}`.toLowerCase().includes(bookSearch.toLowerCase())).length ? selectorPeople.filter(p => `${p.unit} ${p.rank} ${p.name}`.toLowerCase().includes(bookSearch.toLowerCase())).map(p => <label className={`person-row ${bookSelected.includes(p.id) ? 'checked' : ''}`} key={p.id}><input type={bookSelectionMode === 'single' ? 'radio' : 'checkbox'} name={bookSelectionMode === 'single' ? 'book-single-cadet' : undefined} checked={bookSelected.includes(p.id)} onChange={() => setBookSelected(ids => bookSelectionMode === 'single' ? [p.id] : ids.includes(p.id) ? ids.filter(id => id !== p.id) : [...ids, p.id])}/><span className="unit-number">{p.unit}</span><span className="rank">{p.rank}</span><span className="person-name">{p.name}</span></label>) : <div className="list-message">{people.length ? 'No personnel match your search.' : 'No personnel found in the fixed roster.'}</div>}</div>
              <div className="picker-footer"><Users size={13}/>{loading ? 'Loading personnel…' : `${people.length} personnel in your unit`}<span>{`${bookSelected.length} selected`}</span></div>
            </div>
            
          </div>
        </section>
        <aside className="preview-column"><section className="panel preview-panel">
          <div className="preview-heading"><div><span className="eyebrow">YOUR MESSAGE</span><h2>Report preview</h2></div><span className="preview-status generated"><span/>Live preview</span></div>
          <><pre className="generated-text">{bookPreview}</pre><div className="report-actions"><button className="btn primary" onClick={() => void copy(bookPreview)}><Copy size={15}/>Copy report</button></div></>
          <div className="preview-bottom"><Shield size={14}/>Consistent reporting. Every movement.</div>
        </section><div className="tip-card"><span className="tip-icon"><Info size={18}/></span><div><h3>A quick tip</h3><p>Book in reports record arrival at a location inside camp. Book out reports record departure from the camp gate.</p></div></div></aside>
      </div> : (activeTab === "emart" || activeTab === "fata-emart") ? <div className="report-grid">
        <section className="panel form-panel">
          <div className="panel-heading"><span className="section-icon"><Users size={19}/></span><div><h2>E-Mart Break message</h2><p>Select cadets from the unit namelist.</p></div><span className="step-indicator">01 / 02</span></div>
          <div className="form-section">
            <div className="section-label"><span>01</span>Report details</div>
            <Field label="Report template"><div className="input-icon template-select"><select value={emartTemplate} onChange={e => { const period=e.target.value; setEmartTemplate(period); setEmartGreeting(`Good ${period} ${workspaceSection === 'fata' ? 'Sirs, Ma’am, and Trainers' : 'Trainers'},`) }}>{['Morning','Afternoon','Evening'].map(t => <option key={t} value={t}>{t} Report</option>)}</select></div></Field>
            <Field label="Greeting"><input required maxLength={200} value={emartGreeting} onChange={e => setEmartGreeting(e.target.value)}/></Field>
          </div>
          <div className="form-section">
            <div className="section-label"><span>02</span>Personnel selection</div>
            <div className="personnel-picker">
              <div className="picker-label"><span>Cadets visiting E-Mart<b>{emartSelected.length} selected</b></span><div><button type="button" onClick={() => setEmartSelected([])}>Clear</button></div></div>
              <div className="search-input"><Search size={16}/><input aria-label="Search personnel for E-Mart" placeholder="Search by name, unit, or rank…" value={emartSearch} onChange={e => setEmartSearch(e.target.value)}/></div>
              <div className="personnel-list">{loading ? <div className="loading-rows">{[1,2,3].map(i => <div key={i} className="skeleton-row"/>)}</div> : loadError ? <div className="list-message">Unable to load personnel. <button type="button" onClick={() => void refresh()}>Try again</button></div> : selectorPeople.filter(p => `${p.unit} ${p.rank} ${p.name}`.toLowerCase().includes(emartSearch.toLowerCase())).length ? selectorPeople.filter(p => `${p.unit} ${p.rank} ${p.name}`.toLowerCase().includes(emartSearch.toLowerCase())).map(p => <label className={`person-row ${emartSelected.includes(p.id) ? 'checked' : ''}`} key={p.id}><input type="checkbox" checked={emartSelected.includes(p.id)} onChange={() => setEmartSelected(ids => ids.includes(p.id) ? ids.filter(id => id !== p.id) : [...ids,p.id])}/><span className="unit-number">{p.unit}</span><span className="rank">{p.rank}</span><span className="person-name">{p.name}</span></label>) : <div className="list-message">{people.length ? 'No personnel match your search.' : 'No personnel found in the fixed roster.'}</div>}</div>
              <div className="picker-footer"><Users size={13}/>{loading ? 'Loading personnel…' : `${people.length} personnel in your unit`}<span>{emartSelected.length} selected</span></div>
            </div>
          </div>
        </section>
        <aside className="preview-column"><section className="panel preview-panel">
          <div className="preview-heading"><div><span className="eyebrow">YOUR MESSAGE</span><h2>Message preview</h2></div><span className="preview-status generated"><span/>Live preview</span></div>
          <pre className="generated-text">{emartGreeting.trim()+"\n\nThe following cadets will be visiting E-Mart during Lunch:\n\n"+(emartSelected.length ? selectorPeople.filter(p => emartSelected.includes(p.id)).map(p => `${p.unit} ${p.rank} ${p.name}`).join("\n") : "")+"\n\n"+(workspaceSection === "fata" ? "Thank you Sirs, Ma’am, and Trainers." : "Thank you Trainers.")}</pre>
          <div className="report-actions"><button className="btn primary" disabled={!emartGreeting.trim() || !emartSelected.length || loading || loadError} onClick={() => void copy(emartGreeting.trim()+"\n\nThe following cadets will be visiting E-Mart during Lunch:\n\n"+selectorPeople.filter(p => emartSelected.includes(p.id)).map(p => `${p.unit} ${p.rank} ${p.name}`).join("\n")+"\n\n"+(workspaceSection === "fata" ? "Thank you Sirs, Ma’am, and Trainers." : "Thank you Trainers."))}><Copy size={15}/>Copy WhatsApp message</button></div>
          <div className="preview-bottom"><Shield size={14}/>Consistent reporting. Every movement.</div>
        </section><div className="tip-card"><span className="tip-icon"><Info size={18}/></span><div><h3>A quick tip</h3><p>Select any number of cadets using the searchable unit namelist.</p></div></div></aside>
      </div> : <div className="report-grid movement-report-grid">
        <section className="panel form-panel"><div className="panel-heading"><span className="section-icon"><FileText size={19}/></span><div><h2>Create movement report</h2><p>Fill in the details of your team’s movement.</p></div><span className="step-indicator">01 / 02</span></div>
          <div>
            <div className="form-section"><div className="section-label"><span>01</span>Report details</div><div className="two-col"><Field label="Report template"><div className="input-icon template-select"><select value={template} onChange={e => { setTemplate(e.target.value); setGreeting(`Good ${e.target.value} Trainers,`) }}>{['Morning','Afternoon','Evening'].map(t => <option key={t} value={t}>{t} Report</option>)}</select></div></Field>{mode !== 'single' && <Field label="Unit designation"><select value={unitDesignation} onChange={e => setUnitDesignation(e.target.value)}><option>86th FAOCC</option><option>86th FAOCC less the MTR cadets</option><option>86th FAOCC LSN</option><option>86th FAOCC FA</option><option>86th FAOCC FATA</option><option>86th FAOCC MTR</option></select></Field>}</div><Field label="Greeting"><input required maxLength={200} value={greeting} onChange={e => setGreeting(e.target.value)}/></Field></div>
            <div className="form-section"><div className="section-label"><span>02</span>Movement details</div><Field label="Time of movement"><div className="time-row"><div className="input-icon"><Clock3 size={16}/><input inputMode="numeric" placeholder="e.g. 0550" required maxLength={4} value={time} onChange={e => setTime(e.target.value.replace(/\D/g,''))}/><span className="input-suffix">HRS</span></div><button type="button" className="btn subtle" onClick={() => { const n = new Date(); setTime(`${String(n.getHours()).padStart(2,'0')}${String(n.getMinutes()).padStart(2,'0')}`);  }}>Use current time</button></div></Field><div className="location-row"><Field label="Origin"><div className="location-combo"><div className="input-icon"><MapPin size={16}/><input list="locations" required placeholder="Type or choose location" value={origin} onChange={e => setOrigin(e.target.value.toUpperCase())}/></div><select aria-label="Choose origin location" value={destinations.includes(origin) ? origin : ""} onChange={e => setOrigin(e.target.value)}><option value="">Choose…</option>{destinations.map(l => <option key={l} value={l}>{l}</option>)}</select></div></Field><button type="button" className="swap-button" title="Swap origin and destination" aria-label="Swap origin and destination" onClick={() => { setOrigin(destination); setDestination(origin);  }}><ArrowRightLeft size={18}/></button><Field label="Destination"><div className="location-combo"><div className="input-icon"><MapPin size={16}/><input list="locations" required placeholder="Type or choose location" value={destination} onChange={e => setDestination(e.target.value.toUpperCase())}/></div><select aria-label="Choose destination location" value={destinations.includes(destination) ? destination : ""} onChange={e => setDestination(e.target.value)}><option value="">Choose…</option>{destinations.map(l => <option key={l} value={l}>{l}</option>)}</select></div></Field></div><datalist id="locations">{Array.from(new Set([...locations, ...destinations])).map(l => <option key={l} value={l}/>)}</datalist></div>
            <div className="form-section"><div className="section-label"><span>03</span>Personnel & report mode</div><div className="mode-grid">{modes.map(m => <label className={`mode-option ${mode === m.value ? 'selected' : ''}`} key={m.value}><input type="radio" name="mode" value={m.value} checked={mode === m.value} onChange={() => { setMode(m.value); if (m.value === 'single') setSelected(s => s.slice(0, 1)) }}/><span><strong>{m.value === 'exclusion' && unitDesignation === '86th FAOCC less the MTR cadets' ? '86th FAOCC less the MTR cadets and the following cadets' : m.title}</strong><small>{m.description}</small></span></label>)}</div>
            {needsSelection && <div className="personnel-picker"><div className="picker-label"><span>{mode === 'exclusion' || exceptPlatoon !== null ? 'Personnel to exclude' : 'Personnel moving'}<b>{(exceptPlatoon !== null ? selectedExceptions.length : selectedPeople.length)} selected</b></span><div>{mode !== 'single' && <><button type="button" onClick={() => { setSelected(s => Array.from(new Set([...s, ...filtered.filter(p => exceptPlatoon === null || p.platoon === exceptPlatoon).map(p => p.id)])));  }}>Select all shown</button><span> / </span></> }<button type="button" onClick={() => { setSelected([]);  }}>Clear</button></div></div><div className="search-input"><Search size={16}/><input aria-label="Search personnel" placeholder="Search by name, unit, or rank…" value={search} onChange={e => setSearch(e.target.value)}/></div><div className="personnel-list">{loading ? <div className="loading-rows">{[1,2,3].map(i => <div key={i} className="skeleton-row"/>)}</div> : loadError ? <div className="list-message">Unable to load personnel. <button type="button" onClick={() => void refresh()}>Try again</button></div> : filtered.filter(p => exceptPlatoon === null || p.platoon === exceptPlatoon).length ? filtered.filter(p => exceptPlatoon === null || p.platoon === exceptPlatoon).map(p => <label className={`person-row ${selected.includes(p.id) ? 'checked' : ''}`} key={p.id}><input type={mode === 'single' ? 'radio' : 'checkbox'} name={mode === 'single' ? 'single-cadet' : undefined} checked={selected.includes(p.id)} onChange={() => setSelected(s => mode === 'single' ? [p.id] : s.includes(p.id) ? s.filter(id => id !== p.id) : [...s,p.id])}/><span className="unit-number">{p.unit}</span><span className="rank">{p.rank}</span><span className="person-name">{p.name}</span></label>) : <div className="list-message">{people.length ? 'No personnel match your search.' : 'No personnel found in the fixed roster.'}</div>}</div><div className="picker-footer"><Users size={13}/>{loading ? 'Loading personnel…' : exceptPlatoon !== null ? 'Platoon ' + exceptPlatoon + ': ' + platoonPeople.length + ' personnel' : people.length + ' personnel in your unit'}<span>{count} moving</span></div></div>}
            </div>
          </div>
        </section>
        <aside className="preview-column"><section className="panel preview-panel"><div className="preview-heading"><div><span className="eyebrow">YOUR REPORT</span><h2>Report preview</h2></div><span className="preview-status generated"><span/>Live preview</span></div><><div className="route-summary"><span><MapPin size={14}/>{movementFrom}</span><ArrowRight size={18}/><span><MapPin size={14}/>{movementTo}</span></div><div className="report-meta"><span><Clock3 size={14}/>{time || '[TIME]'} HRS</span><span><Users size={14}/>{count} personnel moving</span></div><pre className="generated-text">{movementPreview}</pre><div className="report-actions"><button className="btn primary" onClick={() => void copy(movementPreview)}><Copy size={15}/>Copy report</button>{movementNames && <button className="names-button" onClick={() => void copy(movementNames)}><Users size={14}/>Copy names only</button>}</div></><div className="preview-bottom"><Shield size={14}/>Consistent reporting. Every movement.</div></section><div className="tip-card"><span className="tip-icon"><Info size={18}/></span><div><h3>A quick tip</h3><p>Moving as a full unit? Select <strong>Entire unit</strong> to create your report without selecting personnel individually.</p></div></div><div className="workflow-note"><CheckCheck size={16}/><span>Built for the way your team moves.</span></div></aside>
      </div>}
      <footer className="footer"><span><Shield size={14}/>86th FAOCC <span className="footer-divider">/</span> Report Generator</span></footer>
    </main>
  </div>
}
