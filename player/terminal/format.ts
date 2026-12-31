// Portable text renderer for either adventure format and either game engine.
// Accept only the public fields needed for a plain transcript.
type Part =
  | { type: 'text' | 'illustration'; text: string }
  | { type: 'location'; location: {
      description: string
      visibleObjects?: readonly { name: string }[]
      exits: readonly { label: string }[]
    } }

function paragraphs(messages: readonly string[]) {
  return messages.filter(message => message.trim()).map((message, i, parts) => {
    if (i > 0) message = message.replace(/^[\r\n]+/, '')
    if (i < parts.length - 1) message = message.replace(/[\r\n]+$/, '')
    return message
  }).join('\n\n')
}

export function formatPart(part: Part): string {
  if (part.type!=='location') return part.text
  const {description,visibleObjects,exits} = part.location
  return paragraphs([description,
    visibleObjects?.length ? 'You see ' + visibleObjects.map(o=>o.name).join(', ') + '.' : '',
    exits.length ? 'Exits: ' + exits.map(e=>e.label).join(', ') : ''])
}

export function formatReply(parts: readonly Part[]): string {
  return paragraphs(parts.map(formatPart))
}
