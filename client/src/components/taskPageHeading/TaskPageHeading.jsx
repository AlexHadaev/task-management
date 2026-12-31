import './taskPageHeading.scss'
export const TaskPageHeading = ({ selectedProject }) => {
  return (
      <div className="page-heading">
          <span className="eyebrow">{selectedProject ? 'ПРОЕКТ' : 'ОБЗОР'}</span>
          <h2>{selectedProject?.name || 'Все задачи'}</h2>
      </div>
  )
}