import { type FormEvent, useState } from 'react'
import { type Callback, post } from './api.ts'

const newDraft = () => ({
  customerName: '',
  phone: '',
  language: '',
  requestKey: crypto.randomUUID(),
})
type Draft = ReturnType<typeof newDraft>
type Field = Exclude<keyof Draft, 'requestKey'>

function validate(draft: Draft) {
  const errors: Partial<Record<Field, string>> = {}
  if (!draft.customerName.trim()) errors.customerName = 'Enter the customer’s name'
  if (!/^[0-9]{10}$/.test(draft.phone)) errors.phone = 'Enter exactly 10 digits'
  if (!draft.language) errors.language = 'Choose a language'
  return errors
}

export function CreateForm({ onCreated }: { onCreated: () => void }) {
  const [draft, setDraft] = useState(newDraft)
  const [showErrors, setShowErrors] = useState(false)
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<{ created?: string; error?: string }>({})
  const errors = showErrors ? validate(draft) : {}

  const edit = (field: Field, value: string) =>
    setDraft({ ...draft, [field]: value, requestKey: crypto.randomUUID() })

  async function submit(event: FormEvent) {
    event.preventDefault()
    setResult({})
    setShowErrors(true)
    if (Object.keys(validate(draft)).length > 0) return

    setSaving(true)
    try {
      const callback = await post<Callback>('/callbacks', draft)
      setResult({ created: `Callback #${callback.id} for ${callback.customerName} created` })
      setDraft(newDraft())
      setShowErrors(false)
      onCreated()
    } catch (error) {
      setResult({ error: (error as Error).message })
    }
    setSaving(false)
  }

  const field = (name: Field) => ({
    id: name,
    value: draft[name],
    onChange: (event: { target: { value: string } }) => edit(name, event.target.value),
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': `${name}-error`,
  })
  const fieldError = (name: Field) => (
    <small id={`${name}-error`} className="error">
      {errors[name]}
    </small>
  )

  return (
    <section>
      <h2>New callback</h2>
      <form onSubmit={submit} noValidate>
        <label htmlFor="customerName">Customer name</label>
        <input {...field('customerName')} autoComplete="off" />
        {fieldError('customerName')}

        <label htmlFor="phone">Phone</label>
        <input {...field('phone')} type="tel" autoComplete="off" />
        {fieldError('phone')}

        <label htmlFor="language">Language</label>
        <select {...field('language')}>
          <option value="">Choose…</option>
          <option value="hindi">Hindi</option>
          <option value="kannada">Kannada</option>
          <option value="tamil">Tamil</option>
        </select>
        {fieldError('language')}

        <button
          disabled={saving}
          // Ignore the second click of a double-click.
          onClick={(event) => event.detail > 1 && event.preventDefault()}
        >
          {saving ? 'Creating…' : 'Create callback'}
        </button>
      </form>
      {result.created && <p role="status">{result.created}</p>}
      {result.error && (
        <p className="error" role="alert">
          {result.error}
        </p>
      )}
    </section>
  )
}
