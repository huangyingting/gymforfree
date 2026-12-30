import type { ReadingResource, SpineTheme } from '@/types/gym';

export interface PublisherIconSpec {
  bg: string;
  src: string;
  widthPct: number;
}

export const PUBLISHER_ICONS: Record<string, PublisherIconSpec> = {
  OpenStax: {
    bg: '#fff',
    src: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTMwcHgiIGhlaWdodD0iMTMwcHgiIHZpZXdCb3g9IjAgMCAxMzAgMTMwIiB2ZXJzaW9uPSIxLjEiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgeG1sbnM6eGxpbms9Imh0dHA6Ly93d3cudzMub3JnLzE5OTkveGxpbmsiPgogICAgPGcgc3Ryb2tlPSJub25lIiBzdHJva2Utd2lkdGg9IjEiIGZpbGw9Im5vbmUiIGZpbGwtcnVsZT0iZXZlbm9kZCI+CiAgICAgICAgPHBhdGggZD0iTTEyOS4wMzMsNDIuODMzIEMxMjguOTgwMTY5LDQzLjk1MDM1ODggMTI4LjQ4NTI0Nyw0NS4wMDA4NjQ5IDEyNy42NTcyOSw0NS43NTMwNDEzIEMxMjYuODI5MzM0LDQ2LjUwNTIxNzggMTI1LjczNjI4Nyw0Ni44OTczMzgzIDEyNC42MTksNDYuODQzIEwyNi4xNjksNDIuMTczIEMyMy44NDM3ODA1LDQyLjA1NzU5MSAyMi4wNTAzMTU4LDQwLjA4MjU0MzUgMjIuMTU5LDM3Ljc1NyBMMjIuNTY5LDI5LjAyIEMyMi42MjEwMzIzLDI3LjkwMDc1MjIgMjMuMTE2NTU4OSwyNi44NDgyODAyIDIzLjk0NjEwNDksMjYuMDk1MTAyNyBDMjQuNzc1NjUwOSwyNS4zNDE5MjUyIDI1Ljg3MDk0MjIsMjQuOTUwMDMxIDI2Ljk5LDI1LjAwNiBMMTI1LjQzNSwyOS42ODIgQzEyNy43NjExMDIsMjkuNzk0NzQ4IDEyOS41NTY2MzcsMzEuNzY5NzAyMyAxMjkuNDQ4LDM0LjA5NiBMMTI5LjAzMyw0Mi44MzMiIGZpbGw9IiM3MkE2NDgiPjwvcGF0aD4KICAgICAgICA8cGF0aCBkPSJNOTYuNjc3LDc0LjgwNyBDOTYuNjc3NTMxMiw3NS40NzgxNjA0IDk2LjQxMTE0OSw3Ni4xMjE5ODQ1IDk1LjkzNjU2NjcsNzYuNTk2NTY2NyBDOTUuNDYxOTg0NSw3Ny4wNzExNDkgOTQuODE4MTYwNCw3Ny4zMzc1MzEyIDk0LjE0Nyw3Ny4zMzcgTDE0LjA4LDc3LjMzNyBDMTIuNjgsNzcuMzM3IDExLjU1LDc2LjIwNyAxMS41NSw3NC44MDcgTDExLjU1LDYyLjI5NyBDMTEuNTUsNjAuODk5NzE5NiAxMi42ODI3MTk2LDU5Ljc2NyAxNC4wOCw1OS43NjcgTDk0LjE0OCw1OS43NjcgQzk1LjU0NTI4MDQsNTkuNzY3IDk2LjY3OCw2MC44OTk3MTk2IDk2LjY3OCw2Mi4yOTcgTDk2LjY3OCw3NC44MDciIGZpbGw9IiM1ODVBNTgiPjwvcGF0aD4KICAgICAgICA8cGF0aCBkPSJNMTIxLjMwNCw4OC4zMzcgQzEyMS4zNDYsODkuNzM1IDEyMC4yODksOTAuOTAyIDExOC45MzQsOTAuOTQ3IEwyOC42LDkzLjc2MyBDMjcuMjQ3LDkzLjgwMyAyNi4xMTUsOTIuNzAzIDI2LjA3Miw5MS4zMDggTDI1LjgzOSw4My44NzQgQzI1Ljc4OSw4Mi40NzkgMjYuODQ5LDgxLjMwOSAyOC4yMDksODEuMjY5IEwxMTguNTM5LDc4LjQ0OSBDMTE5Ljg4OSw3OC4zOTkgMTIxLjAxOSw3OS40OTkgMTIxLjA1OSw4MC44OTkgTDEyMS4yODksODguMzI5IiBmaWxsPSIjRUVDQjNGIj48L3BhdGg+CiAgICAgICAgPHBhdGggZD0iTTEwOS4xNywxMDMuNDQ1IEMxMDkuMTcsMTA0Ljg0MSAxMDguMTA1LDEwNS45NzMgMTA2Ljc5LDEwNS45NzMgTDIwLjU2NSwxMDUuOTczIEMxOS4yNDksMTA1Ljk3MyAxOC4xODUsMTA0Ljg0MSAxOC4xODUsMTAzLjQ0NSBMMTguMTg1LDk4LjQ4IEMxOC4xODUsOTcuMDg1IDE5LjI0OSw5NS45NSAyMC41NjUsOTUuOTUgTDEwNi43OSw5NS45NSBDMTA4LjEwNSw5NS45NSAxMDkuMTcsOTcuMDg1IDEwOS4xNyw5OC40OCBMMTA5LjE3LDEwMy40NDUiIGZpbGw9IiMyMjJCNEYiPjwvcGF0aD4KICAgICAgICA8cGF0aCBkPSJNMTExLjM4Nyw1My43NDIgQzExMS4zODcsNTQuNzcyIDEwOS44NTksNTUuNjA5IDEwNy45NzcsNTUuNjA5IEwzLjQxLDU1LjYwOSBDMS41MjgsNTUuNjA5IDAsNTQuNzY5IDAsNTMuNzM5IEwwLDQ5LjY4OSBDMCw0OC42NTkgMS41MjcsNDcuODE5IDMuNDEsNDcuODE5IEwxMDcuOTc2LDQ3LjgxOSBDMTA5Ljg1OSw0Ny44MTkgMTExLjM4Niw0OC42NTkgMTExLjM4Niw0OS42ODkgTDExMS4zODYsNTMuNzM5IiBmaWxsPSIjRTM2RjRBIj48L3BhdGg+CiAgICA8L2c+Cjwvc3ZnPg==',
    widthPct: 74,
  },
  NHS: {
    bg: '#005eb8',
    src: 'data:image/svg+xml;base64,PHN2ZyBjbGFzcz0ibmhzdWstbG9nbyIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIiB4bWxuczp4bGluaz0iaHR0cDovL3d3dy53My5vcmcvMTk5OS94bGluayIgcm9sZT0icHJlc2VudGF0aW9uIiBmb2N1c2FibGU9ImZhbHNlIiB2aWV3Qm94PSIwIDAgNDAgMTYiPgogIDxwYXRoIGZpbGw9IiMwMDVlYjgiIGQ9Ik0wIDBoNDB2MTZIMHoiPjwvcGF0aD4KICA8cGF0aCBmaWxsPSIjZmZmIiBkPSJNMy45IDEuNWg0LjRsMi42IDloLjFsMS44LTloMy4zbC0yLjggMTNIOWwtMi43LTloLS4xbC0xLjggOUgxLjFNMTcuMyAxLjVoMy42bC0xIDQuOWg0TDI1IDEuNWgzLjVsLTIuNyAxM2gtMy41bDEuMS01LjZoLTQuMWwtMS4yIDUuNmgtMy40TTM3LjcgNC40Yy0uNy0uMy0xLjYtLjYtMi45LS42LTEuNCAwLTIuNS4yLTIuNSAxLjMgMCAxLjggNS4xIDEuMiA1LjEgNS4xIDAgMy42LTMuMyA0LjUtNi40IDQuNS0xLjMgMC0yLjktLjMtNC0uN2wuOC0yLjdjLjcuNCAyLjEuNyAzLjIuN3MyLjgtLjIgMi44LTEuNWMwLTIuMS01LjEtMS4zLTUuMS01IDAtMy40IDIuOS00LjQgNS44LTQuNCAxLjYgMCAzLjEuMiA0IC42Ij48L3BhdGg+CiAgCjwvc3ZnPgo=',
    widthPct: 92,
  },
  CDC: {
    bg: '#fff',
    src: 'data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0idXRmLTgiPz4KCjxzdmcgdmVyc2lvbj0iMS4xIiBpZD0iTGF5ZXJfMSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIiB4bWxuczp4bGluaz0iaHR0cDovL3d3dy53My5vcmcvMTk5OS94bGluayIgeD0iMHB4IiB5PSIwcHgiCgkgd2lkdGg9IjIyOCIgaGVpZ2h0PSIxNDciIHZpZXdCb3g9IjAgMCAyMjggMTQ3IiB4bWw6c3BhY2U9InByZXNlcnZlIj4KPHN0eWxlIHR5cGU9InRleHQvY3NzIj4KCS5zdDB7ZmlsbDojMDA1NUI4O30KCS5zdDF7ZmlsbDojRkZGRkZGO30KPC9zdHlsZT4KPGcgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoLTEzNSAtMTYwKSI+Cgk8cGF0aCBjbGFzcz0ic3QwIiBkPSJNMTQxLjIyLDMwMC4xNEgxODZoMTUxLjQ0YzEwLjg4LDAsMTkuODQtOC4yNywyMC45MS0xOC44N2MwLjA3LTAuNzEsMC4xMS0xLjQyLDAuMTEtMi4xNVYxNjUuMDRIMTg4LjkzCgkJaC0yNi42OGMtNy4yNiwwLTEzLjY1LDMuNjgtMTcuNDMsOS4yN2MtMC43NiwxLjEyLTEuNDEsMi4zMS0xLjk0LDMuNTdjLTEuMDYsMi41Mi0xLjY1LDUuMjgtMS42NSw4LjE4VjMwMC4xNHoiLz4KCTxwYXRoIGNsYXNzPSJzdDEiIGQ9Ik0xNjIuMjUsMTYwLjgzYy0xMy45MSwwLTI1LjIzLDExLjMyLTI1LjIzLDI1LjIzdjExOC4yOGgzMS42Mmg2Ljk1aDE2MS44NWMxMy45MSwwLDI1LjIzLTExLjMyLDI1LjIzLTI1LjIzCgkJVjE2MC44M0gxNjIuMjV6IE0zMjYuNTMsMjM5LjIxYy0wLjItMC4yMy0wLjU2LTAuMjUtMC43OC0wLjA1Yy0xLjMyLDEuMTktNS44NCw0Ljc2LTEyLjYxLDQuODhjLTguNTMsMC4xNC0xNy4xNy02LjkzLTE3LjE3LTE5LjIKCQljMC0xMi4yNyw4LjkyLTE5LjIxLDE3LjI3LTE5LjIxYzYuMiwwLDEwLjIsMi45MiwxMS40MSwzLjk1YzAuMjMsMC4xOSwwLjU3LDAuMTcsMC43Ny0wLjA2bDcuNTctOC40MWMwLjE4LTAuMiwwLjItMC41MSwwLjAyLTAuNzIKCQljLTEuMjQtMS40OS02LjU3LTYuODktMTguNTEtNi44OWMtMS4xMSwwLTIuMjUsMC4wNi0zLjQxLDAuMTdsNDUuNjEtMjguNjNoMS43NnY2Mi40NWwtMzEuMTUsMTIuNTlMMzI2LjUzLDIzOS4yMXogTTI0My4zMywyNDIuNDkKCQloLTYuMzdjLTAuMzEsMC0wLjU2LTAuMjUtMC41Ni0wLjU2di0zNC43OGMwLTAuMzEsMC4yNS0wLjU2LDAuNTYtMC41Nmg3LjMxYzExLjI4LDAsMTguNzcsNS41NiwxOC43NywxNy40MwoJCUMyNjMuMDQsMjM3Ljc5LDI1NS43MiwyNDIuNDksMjQzLjMzLDI0Mi40OXogTTI0MC45NSwxOTQuMjloLTE3LjMyYy0wLjMxLDAtMC41NiwwLjI1LTAuNTYsMC41NnY1OS40YzAsMC4wOCwwLjAyLDAuMTUsMC4wNCwwLjIyCgkJbC02NS4yNCw0NS42OGgtNi4xbDQwLjA1LTQ0LjQ4YzIuMDMsMC4zNCw0LjAzLDAuNTEsNS45MywwLjUxYzExLjg1LDAsMTguMTMtNi4yNCwxOS41NS03Ljg3YzAuMTktMC4yMSwwLjE5LTAuNTMsMC0wLjc0CgkJbC03LjUyLTguMzZjLTAuMi0wLjIzLTAuNTYtMC4yNS0wLjc4LTAuMDVjLTEuMzIsMS4xOS01Ljg0LDQuNzYtMTIuNjEsNC44OGMtOC41MywwLjE0LTE3LjE3LTYuOTMtMTcuMTctMTkuMgoJCWMwLTEyLjI3LDguOTItMTkuMjEsMTcuMjctMTkuMjFjNi4yLDAsMTAuMiwyLjkyLDExLjQxLDMuOTVjMC4yMywwLjE5LDAuNTcsMC4xNywwLjc3LTAuMDZsNy41Ny04LjQxYzAuMTgtMC4yLDAuMi0wLjUxLDAuMDItMC43MgoJCWMtMS4yNC0xLjQ5LTYuNTctNi44OS0xOC41MS02Ljg5Yy01LjkyLDAtMTIuNjksMS41My0xOC40OCw1LjFsMTIuODgtMzMuNTZoNzYuNjZMMjQwLjk1LDE5NC4yOXogTTE0Mi44OCwxNzcuODgKCQljMC41My0xLjI2LDEuMTgtMi40NSwxLjk0LTMuNTdjMy43OC01LjU5LDEwLjE4LTkuMjcsMTcuNDMtOS4yN2gyNi4zNWwtMTQuMzksMzcuNDljLTUuMTEsNC45OC04LjYyLDEyLjIzLTguNjIsMjIuMwoJCWMwLDAuMDUsMCwwLjEsMCwwLjE1bC0yNC4zNyw2My40OVYxODYuMDZDMTQxLjIyLDE4My4xNiwxNDEuODEsMTgwLjM5LDE0Mi44OCwxNzcuODh6IE0xNDEuMjIsMjk3Ljc3bDI1LjEtNjUuNDEKCQljMi42NiwxMi45MywxMi4xMywxOS44MSwyMS43NywyMi40N2wtNDAuOCw0NS4zMWgtNi4wN1YyOTcuNzd6IE0xNjMuNjksMzAwLjE0bDY0Ljc2LTQ1LjM0aDE2LjQzYzE4LjAzLDAsMzIuMDEtMTAuNTEsMzIuMDEtMzAuMDgKCQljMC0yMS4yLTEzLjE0LTI5LjctMzEuMzgtMzAuMzdsMjcuOTItMjkuM2g3Ny4wMWwtNDkuNTMsMzEuMDljLTkuOSw0LTE4LjU4LDEyLjg3LTE4LjU4LDI4LjdjMCwxNC4wOCw2LjkzLDIyLjY1LDE1LjQ0LDI3LjE5CgkJbC0xMTkuMTEsNDguMTJIMTYzLjY5eiBNMzU4LjM1LDI4MS4yN2MtMS4wOCwxMC42LTEwLjAzLDE4Ljg3LTIwLjkxLDE4Ljg3aC0xNDkuOWwxMTQuNDMtNDYuMjNjNC4yMSwxLjU1LDguNTgsMi4yNiwxMi41MywyLjI2CgkJYzExLjg1LDAsMTguMTMtNi4yNCwxOS41NS03Ljg3YzAuMTktMC4yMSwwLjE5LTAuNTMsMC0wLjc0bC00LjM3LTQuODVsMjguNzgtMTEuNjN2NDguMDMKCQlDMzU4LjQ2LDI3OS44NCwzNTguNDMsMjgwLjU2LDM1OC4zNSwyODEuMjd6Ii8+CjwvZz4KCjwvc3ZnPgo=',
    widthPct: 84,
  },
  Liftosaur: {
    bg: '#8155f4',
    src: 'data:image/webp;base64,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',
    widthPct: 100,
  },
  MuscleWiki: {
    bg: '#fff',
    src: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0OCA0OCI+PHBhdGggZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMTExIiBzdHJva2Utd2lkdGg9IjMuNCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBkPSJNNy40NDkgMjkuOTk0VjUuNUwyNCAyNS4xMTZMNDAuNTUxIDUuNTM3VjMwLjAyIi8+PHBhdGggZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMTExIiBzdHJva2Utd2lkdGg9IjMuNCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBkPSJNMzMuODA4IDIwLjE4MVY0Mi41TDI0IDI5LjI5M2wtOS44MDggMTMuMTcydi0yMi4zMSIvPjwvc3ZnPg==',
    widthPct: 74,
  },
  'r/bodyweightfitness': {
    bg: '#fff',
    src: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCI+PHBhdGggZmlsbD0iI2ZmNDUwMCIgZD0iTTEyIDBDNS4zNzMgMCAwIDUuMzczIDAgMTJjMCAzLjMxNCAxLjM0MyA2LjMxNCAzLjUxNSA4LjQ4NWwtMi4yODYgMi4yODZDLjc3NSAyMy4yMjUgMS4wOTcgMjQgMS43MzggMjRIMTJjNi42MjcgMCAxMi01LjM3MyAxMi0xMlMxOC42MjcgMCAxMiAwWm00LjM4OCAzLjE5OWMxLjEwNCAwIDEuOTk5Ljg5NSAxLjk5OSAxLjk5OSAwIDEuMTA1LS44OTUgMi0xLjk5OSAyLS45NDYgMC0xLjczOS0uNjU3LTEuOTQ3LTEuNTM5di4wMDJjLTEuMTQ3LjE2Mi0yLjAzMiAxLjE1LTIuMDMyIDIuMzQxdi4wMDdjMS43NzYuMDY3IDMuNC41NjcgNC42ODYgMS4zNjMuNDczLS4zNjMgMS4wNjQtLjU4IDEuNzA3LS41OCAxLjU0NyAwIDIuODAyIDEuMjU0IDIuODAyIDIuODAyIDAgMS4xMTctLjY1NSAyLjA4MS0xLjYwMSAyLjUzMS0uMDg4IDMuMjU2LTMuNjM3IDUuODc2LTcuOTk3IDUuODc2LTQuMzYxIDAtNy45MDUtMi42MTctNy45OTgtNS44Ny0uOTU0LS40NDctMS42MTQtMS40MTUtMS42MTQtMi41MzggMC0xLjU0OCAxLjI1NS0yLjgwMiAyLjgwMy0yLjgwMi42NDUgMCAxLjIzOS4yMTggMS43MTIuNTg1IDEuMjc1LS43OSAyLjg4MS0xLjI5MSA0LjY0LTEuMzY1di0uMDFjMC0xLjY2MyAxLjI2My0zLjAzNCAyLjg4LTMuMjA3LjE4OC0uOTExLjk5My0xLjU5NSAxLjk1OS0xLjU5NVptLTguMDg1IDguMzc2Yy0uNzg0IDAtMS40NTkuNzgtMS41MDYgMS43OTctLjA0NyAxLjAxNi42NCAxLjQyOSAxLjQyNiAxLjQyOS43ODYgMCAxLjM3MS0uMzY5IDEuNDE4LTEuMzg1LjA0Ny0xLjAxNy0uNTUzLTEuODQxLTEuMzM4LTEuODQxWm03LjQwNiAwYy0uNzg2IDAtMS4zODUuODI0LTEuMzM4IDEuODQxLjA0NyAxLjAxNy42MzQgMS4zODUgMS40MTggMS4zODUuNzg1IDAgMS40NzMtLjQxMyAxLjQyNi0xLjQyOS0uMDQ2LTEuMDE3LS43MjEtMS43OTctMS41MDYtMS43OTdabS0zLjcwMyA0LjAxM2MtLjk3NCAwLTEuOTA3LjA0OC0yLjc3LjEzNS0uMTQ3LjAxNS0uMjQxLjE2OC0uMTgzLjMwNS40ODMgMS4xNTQgMS42MjIgMS45NjQgMi45NTMgMS45NjQgMS4zMyAwIDIuNDctLjgxIDIuOTUzLTEuOTY0LjA1Ny0uMTM3LS4wMzctLjI5LS4xODQtLjMwNS0uODYzLS4wODctMS43OTUtLjEzNS0yLjc2OS0uMTM1WiIvPjwvc3ZnPg==',
    widthPct: 78,
  },
};

export const PUBLISHER_DOMAINS: Record<string, string> = {
  'Stronger By Science': 'www.strongerbyscience.com',
  'The Fitness Wiki': 'thefitness.wiki',
  OpenLearn: 'www.open.edu',
  'ACE Fitness': 'www.acefitness.org',
  'ExRx.net': 'exrx.net',
  ACSM: 'acsm.org',
};

export const PUBLISHER_MONOS: Record<string, string> = {
  'Stronger By Science': 'S',
  OpenStax: 'OS',
  'The Fitness Wiki': 'W',
  OpenLearn: 'OU',
  MuscleWiki: 'M',
  'r/bodyweightfitness': 'R',
  NHS: 'NHS',
  'ACE Fitness': 'ACE',
  CDC: 'CDC',
  'ExRx.net': 'Rx',
  ACSM: 'AC',
  Liftosaur: 'L',
};

export const PUBLISHER_THEMES: Record<string, SpineTheme[]> = {
  'Stronger By Science': [
    { bg: '#16161a', fg: '#f4f1ea', fontStyle: 's', pillBadge: true },
    { bg: '#c4342b', fg: '#fff', fontStyle: 's', pillBadge: true },
    { bg: '#efe7d6', fg: '#17140f', fontStyle: 'sb', pillBadge: false },
    { bg: '#1f3a5c', fg: '#f3efe6', fontStyle: 's', pillBadge: true },
  ],
  OpenStax: [
    { bg: '#f47641', fg: '#1d0c03', fontStyle: 'gb', pillBadge: false },
    { bg: '#0f2f3d', fg: '#eaf4f4', fontStyle: 's', pillBadge: true },
  ],
  'The Fitness Wiki': [
    { bg: '#f3eee2', fg: '#1a1a1a', fontStyle: 's', pillBadge: false },
    { bg: '#2f5d46', fg: '#f3f3e9', fontStyle: 's', pillBadge: true },
  ],
  OpenLearn: [
    { bg: '#10316b', fg: '#fff', fontStyle: 's', pillBadge: true },
    { bg: '#d9e4ef', fg: '#0e1f3d', fontStyle: 'sb', pillBadge: false },
    { bg: '#6d1f4a', fg: '#fff', fontStyle: 's', pillBadge: true },
  ],
  MuscleWiki: [{ bg: '#fafafa', fg: '#111', fontStyle: 'gb', pillBadge: false }],
  'r/bodyweightfitness': [
    { bg: '#ff4500', fg: '#1f0800', fontStyle: 'gb', pillBadge: false },
  ],
  NHS: [
    { bg: '#005eb8', fg: '#fff', fontStyle: 'gb', pillBadge: true },
    { bg: '#e8eef4', fg: '#003a73', fontStyle: 'gb', pillBadge: false },
  ],
  'ACE Fitness': [
    { bg: '#2a2a2e', fg: '#ffcf4a', fontStyle: 'gb', pillBadge: true },
  ],
  CDC: [{ bg: '#0b4778', fg: '#fff', fontStyle: 's', pillBadge: true }],
  'ExRx.net': [
    { bg: '#7a1420', fg: '#fbeeda', fontStyle: 's', pillBadge: true },
  ],
  ACSM: [{ bg: '#f2c14b', fg: '#1f1503', fontStyle: 'sb', pillBadge: false }],
  Liftosaur: [{ bg: '#8356f6', fg: '#fff', fontStyle: 'gb', pillBadge: true }],
};

export const READING_RESOURCES: ReadingResource[] = [
  {
    title: 'Complete Strength Training Guide',
    publisher: 'Stronger By Science',
    category: 'Guide',
    url: 'https://www.strongerbyscience.com/complete-strength-training-guide/',
    description:
      'How strength is built, from muscle size to skill, and what to do in each year of training.',
  },
  {
    title: 'Anatomy and Physiology 2e',
    publisher: 'OpenStax',
    category: 'Textbook',
    url: 'https://openstax.org/books/anatomy-and-physiology-2e/pages/preface',
    description:
      'A full college textbook. The muscle chapters explain what you see on the figure here.',
  },
  {
    title: 'Basic Beginner Routine',
    publisher: 'The Fitness Wiki',
    category: 'Program',
    url: 'https://thefitness.wiki/routines/r-fitness-basic-beginner-routine/',
    description:
      'Two barbell workouts you alternate three days a week. Made for the first few months.',
  },
  {
    title: 'Training for Endurance',
    publisher: 'OpenLearn',
    category: 'Course',
    url: 'https://www.open.edu/openlearn/health-sports-psychology/training-endurance-sport-and-fitness/content-section-0',
    description:
      'A free course from The Open University on what endurance is and how to train it.',
  },
  {
    title: 'How to Squat',
    publisher: 'Stronger By Science',
    category: 'Guide',
    url: 'https://www.strongerbyscience.com/how-to-squat/',
    description:
      'Stance, depth, bracing and the fixes for the usual problems, with pictures.',
  },
  {
    title: 'Free Exercise Library',
    publisher: 'MuscleWiki',
    category: 'Library',
    url: 'https://musclewiki.com/exercises',
    description:
      'Pick a muscle and your gear, watch short videos and read the steps.',
  },
  {
    title: 'Recommended Routine',
    publisher: 'r/bodyweightfitness',
    category: 'Program',
    url: 'https://www.reddit.com/r/bodyweightfitness/wiki/kb/recommended_routine/',
    description:
      'A full-body plan with easier and harder versions of every move. You need a bar and a floor.',
  },
  {
    title: 'Nutrition',
    publisher: 'OpenStax',
    category: 'Textbook',
    url: 'https://openstax.org/books/nutrition/pages/preface',
    description:
      'A calm, sourced textbook on food. Good for checking claims you see online.',
  },
  {
    title: 'Strength Exercises at Home',
    publisher: 'NHS',
    category: 'Guide',
    url: 'https://www.nhs.uk/live-well/exercise/strength-and-flexibility-exercises/strength-exercises/',
    description:
      'Gentle moves for anyone starting from zero or coming back after a long break.',
  },
  {
    title: 'How to Bench',
    publisher: 'Stronger By Science',
    category: 'Guide',
    url: 'https://www.strongerbyscience.com/how-to-bench/',
    description: 'Grip width, bar path and leg drive, explained in order.',
  },
  {
    title: 'Supporting Female Performance',
    publisher: 'OpenLearn',
    category: 'Course',
    url: 'https://www.open.edu/openlearn/health-sports-psychology/supporting-female-performance-sport-and-fitness/content-section-overview',
    description:
      'A free course on what affects women who train, and what the research still misses.',
  },
  {
    title: 'Muscle-Building 101',
    publisher: 'The Fitness Wiki',
    category: 'Guide',
    url: 'https://thefitness.wiki/routines/strength-training-muscle-building/',
    description:
      'The rules every sensible program shares, and how to pick one.',
  },
  {
    title: 'Exercise Library',
    publisher: 'ACE Fitness',
    category: 'Library',
    url: 'https://www.acefitness.org/exerciselibrary',
    description:
      'Hundreds of moves with photos and steps, sorted by body part and level.',
  },
  {
    title: 'How to Deadlift',
    publisher: 'Stronger By Science',
    category: 'Guide',
    url: 'https://www.strongerbyscience.com/how-to-deadlift/',
    description:
      'Conventional and sumo, how to set up, and why your back rounds.',
  },
  {
    title: 'Training for Speed and Power',
    publisher: 'OpenLearn',
    category: 'Course',
    url: 'https://www.open.edu/openlearn/health-sports-psychology/training-speed-and-power-sport-and-fitness/content-section-0',
    description:
      'A free course on getting fast and explosive once you are strong.',
  },
  {
    title: 'Activity Guidelines for Adults',
    publisher: 'CDC',
    category: 'Guide',
    url: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html',
    description:
      'How much movement adults need each week, with sample schedules.',
  },
  {
    title: 'Muscle and Joint Directory',
    publisher: 'ExRx.net',
    category: 'Library',
    url: 'https://exrx.net/More',
    description:
      'Deep reference pages on muscles, joints and exercise science. Most of it is free.',
  },
  {
    title: 'Strength and Flex Videos',
    publisher: 'NHS',
    category: 'Videos',
    url: 'https://www.nhs.uk/live-well/exercise/strength-and-flex-exercise-plan-how-to-videos/',
    description: 'Short how-to videos, from the warm-up to the squat.',
  },
  {
    title: '2026 Strength Guidelines',
    publisher: 'ACSM',
    category: 'Guide',
    url: 'https://acsm.org/resistance-training-guidelines-update-2026/',
    description:
      'What 137 reviews say about sets, reps and how often to train.',
  },
  {
    title: 'Basic Beginner, as an App',
    publisher: 'Liftosaur',
    category: 'Program',
    url: 'https://www.liftosaur.com/programs/basicBeginner',
    description:
      'The beginner routine inside a tracker that adds the weight for you.',
  },
];

export interface ThemedReadingResource extends ReadingResource {
  index: number;
  theme: SpineTheme;
}

function colorBucket(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  if (r + g + b > 600) return 'l';
  if (r + g + b < 130) return 'k';
  return b > r ? 'b' : 'r';
}

export const THEMED_RESOURCES: ThemedReadingResource[] = (() => {
  const usage: Record<string, number> = {};
  const prevBuckets: string[] = [];

  return READING_RESOURCES.map((res, idx) => {
    const candidates = PUBLISHER_THEMES[res.publisher] ?? [
      { bg: '#2c2c2e', fg: '#fff', fontStyle: 's', pillBadge: false },
    ];
    let bestIdx = 0;
    let bestScore = Number.POSITIVE_INFINITY;

    candidates.forEach((cand, cIdx) => {
      const bucket = colorBucket(cand.bg);
      const score =
        (bucket === prevBuckets[idx - 1] ? 100 : 0) +
        (idx === READING_RESOURCES.length - 1 && bucket === prevBuckets[0] ? 50 : 0) +
        (usage[res.publisher + cIdx] ?? 0) * 9 +
        cIdx;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = cIdx;
      }
    });

    const chosen = candidates[bestIdx];
    usage[res.publisher + bestIdx] = (usage[res.publisher + bestIdx] ?? 0) + 1;
    prevBuckets.push(colorBucket(chosen.bg));

    return {
      ...res,
      index: idx,
      theme: chosen,
    };
  });
})();
