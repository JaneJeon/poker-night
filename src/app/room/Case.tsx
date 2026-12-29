import { caseIllustration } from '../../case.ts'

const art = { __html: caseIllustration() }

/** The same open case as the original title. Its picture has no user input. */
export function Case() {
  return <div className="case-art" dangerouslySetInnerHTML={art} />
}
