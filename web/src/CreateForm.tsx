import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { createCallback } from './api.ts'

const emptyForm = () => ({
  customerName: '',
  phone: '',
  language: '',
  requestKey: crypto.randomUUID() as string,
})

const rules = {
  customerName: { validate: (value: string) => !!value.trim() || 'Enter the customer’s name' },
  phone: { validate: (value: string) => /^\d{10}$/.test(value) || 'Enter exactly 10 digits' },
  language: { required: 'Choose a language' },
}

export function CreateForm() {
  const queryClient = useQueryClient()
  const { register, handleSubmit, reset, setValue, formState } = useForm({
    defaultValues: emptyForm(),
  })
  const create = useMutation({
    mutationFn: createCallback,
    onSuccess: () => {
      reset(emptyForm())
      return queryClient.invalidateQueries()
    },
  })

  const field = (name: keyof typeof rules) => ({
    ...register(name, rules[name]),
    id: name,
    'aria-invalid': !!formState.errors[name],
    'aria-describedby': `${name}-error`,
  })
  const fieldError = (name: keyof typeof rules) => (
    <small id={`${name}-error`} className="error">
      {formState.errors[name]?.message}
    </small>
  )

  return (
    <section>
      <h2>New callback</h2>
      <form
        onSubmit={handleSubmit((callback) => create.mutate(callback), create.reset)}
        onChange={() => setValue('requestKey', crypto.randomUUID())}
        noValidate
      >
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
          disabled={create.isPending}
          // Ignore the second click of a double-click.
          onClick={(event) => event.detail > 1 && event.preventDefault()}
        >
          {create.isPending ? 'Creating…' : 'Create callback'}
        </button>
      </form>
      {create.data && (
        <p role="status">
          Callback #{create.data.id} for {create.data.customerName} created
          {create.data.status === 'WAITING'
            ? `. No ${create.data.language} agent was free, so it was left waiting.`
            : ' and assigned.'}
        </p>
      )}
      {create.error && (
        <p className="error" role="alert">
          {create.error.message}
        </p>
      )}
    </section>
  )
}
