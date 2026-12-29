import { Component, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { C } from '../theme';
import { Btn, T } from './ui';

/**
 * If a screen ever crashes, show a friendly message with a way back instead of a frozen white screen.
 * (Nothing is reported anywhere — the app collects no data.)
 */
export class ErrorBoundary extends Component<{ children: ReactNode; onReset: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={{ flex: 1, justifyContent: 'center', gap: 16, padding: 28, backgroundColor: C.bg }}>
        <Text style={T.h1}>Oops, a small stumble</Text>
        <Text style={T.body}>Something went wrong. Your progress is safe.</Text>
        <Btn
          title="Back to today"
          onPress={() => {
            this.setState({ failed: false });
            this.props.onReset();
          }}
        />
      </View>
    );
  }
}
