import { Component, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C, FONT } from '../theme';
import { Btn } from './ui';

/**
 * If a screen ever crashes, show a friendly message with a way back instead of a frozen white screen.
 * (Nothing is reported anywhere — the game collects no data.)
 */
export class ErrorBoundary extends Component<{ children: ReactNode; onReset: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={styles.wrap}>
        <Text style={styles.title}>Oops, the case file slipped!</Text>
        <Text style={styles.body}>Something went wrong. Your progress is safe.</Text>
        <Btn
          title="Back to menu"
          onPress={() => {
            this.setState({ failed: false });
            this.props.onReset();
          }}
          style={{ alignSelf: 'stretch', marginTop: 20 }}
        />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: C.bgBottom },
  title: { fontFamily: FONT.bold, fontSize: 26, color: C.ink, textAlign: 'center' },
  body: { fontFamily: FONT.body, fontSize: 16, color: C.soft, textAlign: 'center', marginTop: 8 },
});
