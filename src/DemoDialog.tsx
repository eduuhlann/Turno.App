import {useEffect,useRef} from 'react'
import Icon from './Icon'

// Confirmação antes de gerar os dados fictícios de demonstração.
export default function DemoDialog({open,busy,onClose,onConfirm}:{open:boolean,busy:boolean,onClose:()=>void,onConfirm:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{if(open)ref.current?.showModal();else ref.current?.close()},[open])
 return <dialog ref={ref} onCancel={e=>{e.preventDefault();if(!busy)onClose()}}>
  <div className="dialogtitle"><h2>Gerar dados fictícios</h2><button type="button" className="action" aria-label="Fechar" onClick={onClose}><Icon n="close"/></button></div>
  <div className="fields">
   <p className="demotext">Para demonstrar o sistema, serão criados:</p>
   <ul className="demolist">
    <li><b>30 colaboradores</b> com nomes e funções</li>
    <li><b>10 clientes</b> com códigos e telefones</li>
    <li><b>Almoços</b> de todos os dias úteis do mês passado até hoje</li>
    <li><b>Janelas de atendimento</b> com status variados</li>
    <li><b>Transportes</b> do Relatório Tempo De Rota, com saída, chegada e tempo planejado</li>
   </ul>
   <small>Seus dados reais não são alterados. Para apagar, use "Remover dados fictícios" na faixa amarela que aparece no topo.</small>
  </div>
  <div className="formfoot"><button type="button" className="outline" onClick={onClose}>Cancelar</button><button type="button" className="primary" disabled={busy} onClick={onConfirm}>{busy?'Gerando...':'Gerar dados'}</button></div>
 </dialog>
}
