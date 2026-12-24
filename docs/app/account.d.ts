export interface Snapshot {
  version: 1
  tracks: {url:string; title:string; artist:string; favorite:boolean}[]
  lists: {id:string; name:string; urls:string[]}[]
}
export function accountPanel(root: HTMLElement, lang: string, read: () => Snapshot, apply: (data: Snapshot) => void, desktop?: (challenge: string) => Promise<string>): void

export function currentProfile(): {name: string; avatar: string; badge: string} | null

export function soundCloudConnection(body: Record<string, unknown>): Promise<unknown>
