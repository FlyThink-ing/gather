import { STATUS_LABEL, type ProjectTestState, type Task, type TaskStatus } from './types';

export const testingFeaturesEnabled = process.env.ENABLE_TESTING_FEATURES === 'true';

export function isVisibleTask(task: Pick<Task, 'task_type'>) {
  return testingFeaturesEnabled || task.task_type === 'dev';
}

export function taskStatusLabel(status: TaskStatus) {
  return !testingFeaturesEnabled && status === 'testing' ? '已锁定' : STATUS_LABEL[status];
}

const projectTestStateLabels: Record<ProjectTestState, string> = {
  not_requested: '尚未申请测试',
  requested: '已申请测试',
  scheduled: '已排期',
  testing: '测试中',
  fixing: '修复中',
  passed: '测试已通过',
  no_test_approved: '无需测试已批准',
};

const projectCompletionErrors = new Map([
  ['Project does not exist', '项目不存在。'],
  ['Only the project owner may complete the project', '只有项目负责人可以提交普通完成。'],
]);

export function projectCompletionFeedback(message: string) {
  if (message === 'Admin exception completion requires force=true and a reason') {
    return {
      title: '管理员代办需填写原因',
      message: '普通完成由项目负责人提交。若确需代办，请填写原因。确认后，即使项目尚未满足完成条件，也会标记为已完成。',
      canForce: true,
    };
  }

  const blockers = /^项目仍有阻断项：未完成开发任务 (\d+) 个、.*?待审批 (\d+) 个/.exec(message);
  if (blockers) {
    const [, unfinished, review] = blockers;
    const details = message.slice('项目仍有阻断项：'.length).replace(
      /测试门禁=(true|false)（当前状态 ([a-z_]+)）/,
      (_, gate: string, state: ProjectTestState) =>
        `测试完成条件${gate === 'true' ? '未满足' : '已满足'}（${projectTestStateLabels[state] ?? '状态未知'}）`,
    );
    return {
      title: '项目尚未满足完成条件',
      message: testingFeaturesEnabled ? details : Number(unfinished) || Number(review)
        ? `未完成开发任务 ${unfinished} 个，待审批任务 ${review} 个。`
        : '请联系管理员确认项目完成条件。',
      canForce: true,
    };
  }

  return {
    title: '项目完成失败',
    message: projectCompletionErrors.get(message) ?? (/\p{Script=Han}/u.test(message) ? message : '暂时无法完成项目，请稍后重试。'),
    canForce: false,
  };
}
