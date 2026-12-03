import { Icon } from '../../ui/icons/Icon'
import { EmptyState, Screen } from '../../ui/Screen'

export function NotFound() {
  return (
    <Screen title="">
      <EmptyState icon={<Icon name="explore" size="xl" />} title="Aquí no hay nada" text="Volved atrás para seguir." />
    </Screen>
  )
}
