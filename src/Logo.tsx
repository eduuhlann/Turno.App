import {useId} from 'react'

// Símbolo do Turno: um relógio com seta de ciclo (o turno que gira).
// O mesmo desenho é usado no favicon (index.html) e no PDF (MARK_SVG).
const paths=`<path d="M30.4 15.2A11 11 0 1 1 24.6 10" fill="none" stroke="#fff" stroke-width="3.3" stroke-linecap="round"/>
<path d="M23.2 6.4 27.3 10.3 22.8 13.6" fill="none" stroke="#fff" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M20 14.6v6.1l3.9 2.4" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`
const gradient=(id:string)=>`<linearGradient id="${id}" x1="4" y1="2" x2="36" y2="40" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ff5257"/><stop offset="1" stop-color="#cf1f27"/></linearGradient>`
export const MARK_SVG=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><defs>${gradient('g')}</defs><rect width="40" height="40" rx="11" fill="url(#g)"/>${paths}</svg>`

export function Mark({size=36,className=''}:{size?:number,className?:string}){
 const id=useId().replace(/:/g,'')
 return <svg className={'mark '+className} width={size} height={size} viewBox="0 0 40 40" aria-hidden="true"
  dangerouslySetInnerHTML={{__html:`<defs>${gradient(id)}</defs><rect width="40" height="40" rx="11" fill="url(#${id})"/>${paths}`}}/>
}

// Logo completa: símbolo + "turno." na fonte de títulos.
export function Brand({size=36}:{size?:number}){
 return <span className="brandmark" style={{fontSize:size*.8}}><Mark size={size}/><span className="wordmark">turno<span className="branddot">.</span></span></span>
}
