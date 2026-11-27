import * as React from 'react'
import { memo, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { TouchableOpacity, Vibration } from 'react-native'
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native'
import { AppHelperContext } from '@hooks/app-helper-provider'
import { useSessionUserId } from '@stores/session/use-session-store'
import useWorkouts from '@services/workouts/use-workouts'
import useSaveWorkout from '@services/workouts/use-save-workout'
import useReorderWorkouts from '@services/workouts/use-reorder-workouts'
import useSavePlan from '@services/plans/use-save-plan'
import useSavePlanWorkout from '@services/plans/use-save-plan-workout'
import useWorkoutPlan from '@hooks/use-workout-plan'
import { deepCompare } from '@utils'
import { QUERY_LIMIT, ScreenName, VIBRATION } from '@utils/constants'
import { PlanRouteParams, PlanType, PlansNavigation, WorkoutType, WorkoutsNavigation } from '@utils/types'
import {
  AddMoreButton,
  AppModal,
  ConfirmButton,
  DraggableItem,
  DraggableList,
  DraggableRenderItemParams,
  DraggableScrollContainer,
  GoBackSubmitModal,
  IconButton,
  MyTextInput,
} from '@common'
import EditPlanWorkout from '@components/edit-plan-workout/edit-plan-workout'
import CopyWorkoutsModal from '@components/copy-workouts-modal/copy-workouts-modal'
import WorkoutCard from './workout-card'
import AppFooter from '@common/app-footer/app-footer'
import AppHeader from '@common/app-header/app-header'
import Card from '@common/card/card'
import Stack from '@common/stack/stack'
import Screen from '@common/screen/screen'
import AppText from '@common/app-text/app-text'
import { icon } from '@theme/icons'
import NoDataIcon from '@assets/icons/no-data-icon'
import { useAppInsets } from '@theme/insets'
import styles from './workouts-screen.styles'

type PropsType = {
  isInPlan?: boolean
}

export default memo(function WorkoutsScreen({ isInPlan = false }: PropsType) {
  const navigation = useNavigation<PlansNavigation | WorkoutsNavigation>()
  const route = useRoute<RouteProp<Record<string, PlanRouteParams | undefined>, string>>()
  const planId = isInPlan ? route.params?.planId : undefined
  const { selectedPlan, addWorkout, deleteWorkouts, copyWorkouts } = useWorkoutPlan(planId)
  const { onToggleTabMenu, isTabMenu } = useContext(AppHelperContext)
  const userId = useSessionUserId()
  const { data: libraryWorkouts } = useWorkouts(userId)
  const { saveWorkout } = useSaveWorkout()
  const { mutate: reorderWorkouts } = useReorderWorkouts()
  const { savePlan } = useSavePlan()
  const { savePlanWorkout } = useSavePlanWorkout()
  const { footer } = useAppInsets()
  const scrollContainerStyle = useMemo(() => ({ paddingBottom: footer }), [footer])
  const [workouts, setWorkouts] = useState<WorkoutType[]>()
  const [selectedWorkoutsUids, setSelectedWorkoutsUids] = useState<string[]>([])
  const [planNameInput, setPlanNameInput] = useState<string>(selectedPlan?.name || '')
  const [changeWorkout, setChangeWorkout] = useState<WorkoutType | null>(null)
  const [isSaveChangesModal, setIsSaveChangesModal] = useState(false)
  const [isNewWorkoutModal, setIsNewWorkoutModal] = useState(false)
  const [isDeleteModal, setIsDeleteModal] = useState(false)
  const [isCopyModal, setIsCopyModal] = useState(false)

  const isEditMode = !!selectedWorkoutsUids.length
  const isPlanEdit = isEditMode && isInPlan
  const _workouts = useMemo(
    () => (isInPlan ? selectedPlan?.workouts : libraryWorkouts),
    [isInPlan, libraryWorkouts, selectedPlan?.workouts]
  )
  const isChanged = useMemo(
    () =>
      !deepCompare(selectedPlan, {
        ...selectedPlan,
        name: planNameInput,
        workouts,
      } as PlanType),
    [selectedPlan, planNameInput, workouts]
  )

  useEffect(() => {
    setWorkouts(p => (deepCompare(_workouts, p) ? p : _workouts))
  }, [_workouts])

  useEffect(() => {
    if (isInPlan) navigation.setOptions({ title: selectedPlan?.name })
  }, [isInPlan, navigation, selectedPlan?.name])

  useEffect(() => {
    if (isEditMode && isInPlan) {
      onToggleTabMenu(false)
      return () => onToggleTabMenu(true)
    }
  }, [isEditMode, isInPlan])

  const onSavePlan = useCallback(
    (isClearSelected = true) => {
      if (isChanged && userId && selectedPlan) savePlan(userId, { ...selectedPlan, name: planNameInput, workouts })
      if (isClearSelected) setSelectedWorkoutsUids([])
    },
    [isChanged, selectedPlan, workouts, planNameInput, userId, savePlan]
  )

  const onSaveRefuse = useCallback(() => {
    setPlanNameInput(prev => (prev === selectedPlan?.name ? prev : selectedPlan.name))
    setWorkouts(_workouts)
    setSelectedWorkoutsUids([])
  }, [selectedPlan, _workouts])

  const onAddWorkout = useCallback(
    (newWorkout: WorkoutType) => {
      if (isNewWorkoutModal) addWorkout(newWorkout, isInPlan)
      else {
        setSelectedWorkoutsUids([])
        if (!userId) return
        if (planId) savePlanWorkout(userId, planId, newWorkout)
        else saveWorkout(userId, newWorkout)
      }
    },
    [isNewWorkoutModal, isInPlan, addWorkout, planId, userId, saveWorkout, savePlanWorkout]
  )

  const onDelete = useCallback(() => {
    deleteWorkouts(selectedWorkoutsUids, isInPlan)
    setSelectedWorkoutsUids([])
  }, [deleteWorkouts, selectedWorkoutsUids, isInPlan])

  const onCopy = useCallback(
    (plan: PlanType | undefined) => {
      const selected = workouts.filter(workout => selectedWorkoutsUids.includes(workout.uid))
      setSelectedWorkoutsUids([])
      copyWorkouts(selected, plan)
    },
    [copyWorkouts, selectedWorkoutsUids, workouts]
  )

  const onWorkoutPress = useCallback(
    (workout: WorkoutType) => {
      if (isEditMode) {
        setSelectedWorkoutsUids(p => (p.includes(workout.uid) ? p.filter(p => p !== workout.uid) : [...p, workout.uid]))
        if (selectedWorkoutsUids.length === 1 && isInPlan) onSavePlan(false)
      } else {
        // Rendered by both the Plans stack (isInPlan) and the Workouts stack
        if (planId)
          (navigation as PlansNavigation).navigate(ScreenName.WorkoutInPlan, { workoutId: workout.uid, planId })
        else (navigation as WorkoutsNavigation).navigate(ScreenName.Workout, { workoutId: workout.uid })
      }
    },
    [isInPlan, isEditMode, onSavePlan, selectedWorkoutsUids.length, navigation, planId]
  )

  const onWorkoutLongPress = useCallback(
    (workoutUid: string, drag: () => void) => {
      if (isEditMode) {
        Vibration.vibrate(VIBRATION.BUTTON)
        drag()
      } else {
        Vibration.vibrate(VIBRATION.BUTTON)
        setSelectedWorkoutsUids([workoutUid])
      }
    },
    [isInPlan, isEditMode]
  )

  const renderItem = useCallback(
    ({ item, drag, isActive }: DraggableRenderItemParams<WorkoutType>) => (
      <DraggableItem>
        <Card>
          <TouchableOpacity
            onLongPress={() => onWorkoutLongPress(item.uid, drag)}
            onPress={() => onWorkoutPress(item)}
            disabled={isActive}
          >
            <WorkoutCard workout={item} isSelected={selectedWorkoutsUids.includes(item.uid)} />
          </TouchableOpacity>
        </Card>
      </DraggableItem>
    ),
    [onWorkoutLongPress, onWorkoutPress, selectedWorkoutsUids]
  )

  return (
    <>
      {isEditMode && (
        <AppHeader style={styles.header}>
          <Stack preset='start'>
            <IconButton iconName={icon.close} onPress={() => setSelectedWorkoutsUids([])} />
            <AppText variant='title'>{selectedWorkoutsUids.length}</AppText>
            {workouts.length > selectedWorkoutsUids.length && (
              <IconButton
                margin={10}
                iconName={icon.checkAll}
                onPress={() => setSelectedWorkoutsUids(workouts.map(w => w.uid))}
              />
            )}
          </Stack>
          <Stack preset='end' style={styles.headerActions}>
            {selectedWorkoutsUids.length === 1 && (
              <IconButton
                iconName={icon.edit}
                onPress={() => setChangeWorkout(workouts.find(workout => workout.uid === selectedWorkoutsUids[0]))}
              />
            )}
            <IconButton margin={10} iconName={icon.copy} onPress={() => setIsCopyModal(true)} />
            {!!selectedWorkoutsUids.length && (
              <IconButton iconName={icon.delete} onPress={() => setIsDeleteModal(true)} testID='workouts.delete' />
            )}
          </Stack>
        </AppHeader>
      )}
      <Screen>
        {isPlanEdit && (
          <MyTextInput
            placeholder={'Plan name'}
            onChangeText={setPlanNameInput}
            value={planNameInput}
            type={'underline'}
          />
        )}
        {workouts?.length === 0 && <NoDataIcon />}
        <DraggableScrollContainer style={scrollContainerStyle}>
          <DraggableList
            data={workouts || []}
            renderItem={renderItem}
            keyExtractor={item => item.uid}
            onDragEnd={({ data }) =>
              isInPlan ? setWorkouts(data) : userId && reorderWorkouts({ userId, workoutIds: data.map(w => w.uid) })
            }
          />
        </DraggableScrollContainer>
        {(isNewWorkoutModal || !!changeWorkout) && (
          <EditPlanWorkout
            isModal
            type={'Workout'}
            initialValue={changeWorkout}
            onSubmit={onAddWorkout}
            onClose={() => (isNewWorkoutModal ? setIsNewWorkoutModal(false) : setChangeWorkout(null))}
          />
        )}
      </Screen>
      {!isTabMenu && (
        <AppFooter>
          <ConfirmButton isFooter header='Save Plan' onPress={onSavePlan} />
        </AppFooter>
      )}
      {workouts?.length <= QUERY_LIMIT && (
        <AddMoreButton isAboveFooter={!isTabMenu} onPress={() => setIsNewWorkoutModal(true)} testID='workouts.add' />
      )}
      {isChanged && isInPlan && <GoBackSubmitModal text={`Changes in '${selectedPlan?.name}' plan aren\`t saved!`} />}
      <CopyWorkoutsModal
        isInPlan={isInPlan}
        currentPlanId={planId}
        isOpen={isCopyModal}
        onCopy={onCopy}
        onClose={() => setIsCopyModal(false)}
      />
      <AppModal
        isOpen={isSaveChangesModal}
        header={'Save changes?'}
        confirmText={'Yes'}
        text={`Want to save your changes in '${planNameInput}' plan?`}
        onConfirm={onSavePlan}
        onRefuse={onSaveRefuse}
        onClose={() => setIsSaveChangesModal(false)}
      />
      <AppModal
        isWarning
        header={`Delete plan${selectedWorkoutsUids.length === 1 ? '' : 's'}`}
        text={`Are you sure you want to delete ${
          selectedWorkoutsUids.length === 1
            ? `'${workouts.find(plan => plan.uid === selectedWorkoutsUids[0]).name}'`
            : selectedWorkoutsUids.length
        } workout${selectedWorkoutsUids.length === 1 ? '' : 's'}?`}
        confirmText='Yes, delete'
        isOpen={isDeleteModal}
        onClose={() => setIsDeleteModal(false)}
        onConfirm={() => onDelete()}
      />
    </>
  )
})
