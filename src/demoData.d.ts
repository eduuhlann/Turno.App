import type {Data} from './model'
export function isDemo(id:unknown):boolean
export function buildDemo(today?:Date):Data
export function withoutDemo(data:Data):Data
export function withDemo(data:Data,today?:Date):Data
export function hasDemo(data:Data):boolean
