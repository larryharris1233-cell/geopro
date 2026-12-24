// Build #70 (item 1 — the shutdowns): the app-wide React
// error boundary.
//
// Through #69 the app had NO error boundary anywhere. A throw
// during render or a lifecycle method anywhere in the tree —
// and the Map screen alone is ~23k lines of conditional
// render paths fed by live GPS, route, and POI data — had
// nowhere to land: in a production React Native build an
// uncaught render error tears the whole tree down and the
// native exception path can end the process, which is
// indistinguishable on the road from "the app closed by
// itself." Austin's shutdowns may be native (this boundary
// cannot see those — the breadcrumb trail in
// constants/diagnostics is the capture for that case), but
// every render-throw death is now converted into a recorded,
// recoverable event instead: the error is persisted as FATAL
// with its stack, a 'boundary' crumb is stamped, and the
// driver gets a plain fallback screen with one big restart
// button that remounts the tree. His trip survives in the
// persisted nav session (constants/navSession), so after a
// restart the resume offer brings the route back — the
// boundary turns a dead app into a 5-second detour.
import { Component, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  recordCrumb,
  recordDiagnosticError,
} from '@/constants/diagnostics';
import { colors } from '@/constants/theme';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
  resetKey: number;
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: 'center',
    padding: 28,
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  body: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 21,
    marginTop: 12,
    textAlign: 'center',
  },
  detail: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 10,
    textAlign: 'center',
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    marginTop: 26,
    paddingHorizontal: 34,
    paddingVertical: 16,
  },
  buttonPressed: {
    opacity: 0.75,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
});

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null, resetKey: 0 };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error): void {
    // Recorded as fatal (it ended the visible app) with the
    // stack, plus a crumb so the session trail names it even
    // if the async error write loses a race with anything.
    recordCrumb('boundary', (error?.message ?? String(error)).slice(0, 120));
    void recordDiagnosticError('boundary', error, true);
  }

  private handleRestart = (): void => {
    this.setState((s) => ({ error: null, resetKey: s.resetKey + 1 }));
  };

  render(): ReactNode {
    const { error, resetKey } = this.state;
    if (error) {
      return (
        <View style={styles.wrap}>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.body}>
            The app hit an error and stopped this screen before it could
            take the whole app down. Your trip is saved — tap below and
            the app will offer to resume it.
          </Text>
          <Text style={styles.detail} numberOfLines={3}>
            {error.message}
          </Text>
          <Pressable
            onPress={this.handleRestart}
            accessibilityRole="button"
            accessibilityLabel="Restart the app view"
            style={({ pressed }) => [
              styles.button,
              pressed && styles.buttonPressed,
            ]}>
            <Text style={styles.buttonText}>Restart</Text>
          </Pressable>
        </View>
      );
    }
    return <Fragment key={resetKey}>{this.props.children}</Fragment>;
  }
}
