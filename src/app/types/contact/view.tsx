import { CenterLink, CenterPeople, ContactVisits } from '../../papers/ContactVisits'
import type { TypeView } from '../registry'
import { Facts, Text } from '../view'
import { contactKind, contactLabel } from '../../../domain/contacts'

export const contactView: TypeView<'contact'> = {
  addedOn: true,
  Body: ({ entry: e }) => (
    <>
      <Facts items={[['Qué es', contactLabel(e.data)], ['Dónde atiende', e.data.center ? <CenterLink key="c" contact={e} /> : null], ['Teléfono', e.data.phone ? <a href={`tel:${e.data.phone.replace(/\s/g, '')}`}>{e.data.phone}</a> : null], ['Dirección', e.data.address], ['Email', e.data.email]]} />
      <Text>{e.data.text}</Text>
      {/* La escuela no es sanitaria: ni gente que atiende allí ni citas (tarea 12). */}
      {contactKind(e.data) !== 'escuela' && (
        <>
          <CenterPeople center={e} />
          <ContactVisits contact={e} />
        </>
      )}
    </>
  ),
}
