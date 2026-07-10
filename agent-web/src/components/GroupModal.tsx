import { Button, Input, List, Modal, Popconfirm, Space, Typography } from 'antd'
import { useState } from 'react'
import {
  useCreateGroup,
  useDeleteGroup,
  useGroups,
  useUpdateGroup,
} from '../hooks/useGroups'

interface Props {
  open: boolean
  projectId: number | undefined
  onCancel: () => void
}

/** 项目下的分组管理：新增 / 行内重命名 / 删除（删除后用例变为未分组）。 */
export function GroupModal({ open, projectId, onCancel }: Props) {
  const { data: groups = [] } = useGroups(projectId)
  const createMut = useCreateGroup(projectId)
  const updateMut = useUpdateGroup(projectId)
  const deleteMut = useDeleteGroup(projectId)

  const [newName, setNewName] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editName, setEditName] = useState('')

  const addGroup = () => {
    if (!newName.trim()) return
    createMut.mutate({ name: newName.trim() }, { onSuccess: () => setNewName('') })
  }
  const saveEdit = () => {
    if (editingId != null && editName.trim()) {
      updateMut.mutate(
        { id: editingId, body: { name: editName.trim() } },
        { onSuccess: () => { setEditingId(null); setEditName('') } },
      )
    }
  }

  return (
    <Modal
      title="分组管理"
      open={open}
      onCancel={onCancel}
      footer={<Button onClick={onCancel}>关闭</Button>}
    >
      <Space.Compact style={{ width: '100%', marginBottom: 16 }}>
        <Input
          placeholder="新分组名，如 冒烟/回归"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onPressEnter={addGroup}
          maxLength={100}
        />
        <Button type="primary" onClick={addGroup} loading={createMut.isPending}>
          添加
        </Button>
      </Space.Compact>

      <List
        size="small"
        bordered
        locale={{ emptyText: '暂无分组' }}
        dataSource={groups}
        renderItem={(g) => (
          <List.Item>
            {editingId === g.id ? (
              <Space.Compact style={{ width: '100%' }}>
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onPressEnter={saveEdit}
                />
                <Button type="primary" onClick={saveEdit} loading={updateMut.isPending}>
                  保存
                </Button>
                <Button onClick={() => setEditingId(null)}>取消</Button>
              </Space.Compact>
            ) : (
              <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                <Typography.Text>{g.name}</Typography.Text>
                <Space size="small">
                  <Button
                    size="small"
                    onClick={() => { setEditingId(g.id); setEditName(g.name) }}
                  >
                    编辑
                  </Button>
                  <Popconfirm
                    title={`删除分组「${g.name}」？`}
                    description="该分组下用例将变为未分组"
                    onConfirm={() => deleteMut.mutate(g.id)}
                  >
                    <Button size="small" danger>删除</Button>
                  </Popconfirm>
                </Space>
              </Space>
            )}
          </List.Item>
        )}
      />
    </Modal>
  )
}
