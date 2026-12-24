import { StatusBar } from 'expo-status-bar'
import * as MailComposer from 'expo-mail-composer'
import * as Print from 'expo-print'
import { useMemo, useState } from 'react'
import {
    ActivityIndicator,
    Alert,
    Platform,
    Pressable,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native'

import {
    DEMO_STATEMENTS,
    buildStatementHtml,
    calculateTotal,
    formatCurrency,
    formatPeriod,
    type ResidentStatement,
} from './src/statements'

type AppMode = 'manager' | 'resident'

const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
]

function getPeriodOffset (date: Date, offset: number): Date {
    return new Date(date.getFullYear(), date.getMonth() + offset, 1)
}

function ActionButton ({ label, onPress, disabled = false, secondary = false }: {
    label: string
    onPress: () => void
    disabled?: boolean
    secondary?: boolean
}) {
    return (
        <Pressable
            accessibilityRole='button'
            disabled={disabled}
            onPress={onPress}
            style={({ pressed }) => [
                styles.actionButton,
                secondary && styles.actionButtonSecondary,
                disabled && styles.actionButtonDisabled,
                pressed && !disabled && styles.pressed,
            ]}
        >
            <Text style={[styles.actionButtonText, secondary && styles.actionButtonTextSecondary]}>
                {label}
            </Text>
        </Pressable>
    )
}

function SectionTitle ({ children, trailing }: { children: string, trailing?: string }) {
    return (
        <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>{children}</Text>
            {trailing ? <Text style={styles.sectionTrailing}>{trailing}</Text> : null}
        </View>
    )
}

function StatementRow ({ statement, period, sending, ready, sent, onSend }: {
    statement: ResidentStatement
    period: Date
    sending: boolean
    ready: boolean
    sent: boolean
    onSend: () => void
}) {
    const total = calculateTotal(statement)

    return (
        <View style={styles.statementRow}>
            <View style={styles.personAvatar}>
                <Text style={styles.personAvatarText}>{statement.name.split(' ').map(part => part[0]).join('')}</Text>
            </View>
            <View style={styles.statementInfo}>
                <Text style={styles.personName}>{statement.name}</Text>
                <Text style={styles.personMeta}>Unit {statement.unit} - {formatCurrency(total)}</Text>
            </View>
            <Pressable
                accessibilityRole='button'
                accessibilityLabel={`Email ${statement.name}'s ${formatPeriod(period)} statement`}
                disabled={sending || !ready || sent}
                onPress={onSend}
                style={({ pressed }) => [
                    styles.sendButton,
                    (!ready || sent) && styles.actionButtonDisabled,
                    pressed && styles.pressed,
                ]}
            >
                {sending
                    ? <ActivityIndicator size='small' color={COLORS.greenDark} />
                    : <Text style={styles.sendButtonText}>{sent ? 'Sent' : ready ? 'Email' : 'Ready soon'}</Text>}
            </Pressable>
        </View>
    )
}

const COLORS = {
    background: '#F6F7F4',
    ink: '#17251F',
    secondary: '#68756E',
    green: '#DDF1E6',
    greenDark: '#1C6847',
    dark: '#17372B',
    line: '#E7EAE5',
    white: '#FFFFFF',
}

export default function App () {
    const [mode, setMode] = useState<AppMode>('manager')
    const [period, setPeriod] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
    const [generatedPdfs, setGeneratedPdfs] = useState<Record<string, string>>({})
    const [isGenerating, setIsGenerating] = useState(false)
    const [sentIds, setSentIds] = useState<string[]>([])
    const [sendingId, setSendingId] = useState<string | null>(null)
    const generated = Object.keys(generatedPdfs).length === DEMO_STATEMENTS.length
    const periodLabel = useMemo(() => formatPeriod(period), [period])
    const totalAmount = DEMO_STATEMENTS.reduce((total, statement) => total + calculateTotal(statement), 0)
    const residentStatement = DEMO_STATEMENTS[0]

    async function emailStatement (statement: ResidentStatement, existingPdfUri?: string) {
        if (sendingId) return

        setSendingId(statement.id)
        try {
            const available = await MailComposer.isAvailableAsync()
            if (!available) {
                Alert.alert('Email is not available', 'Set up an email account on this device and try again.')
                return
            }

            const uri = existingPdfUri || (await Print.printToFileAsync({
                html: buildStatementHtml(statement, period),
            })).uri
            const result = await MailComposer.composeAsync({
                recipients: [statement.email],
                subject: `Monthly statement - ${periodLabel} - Unit ${statement.unit}`,
                body: `Hello ${statement.name.split(' ')[0]},\n\nYour ${periodLabel} monthly statement is attached.\n\nCondo Property Management`,
                attachments: [uri],
            })

            if (result.status === 'sent') {
                setSentIds(previous => previous.includes(statement.id) ? previous : [...previous, statement.id])
                Alert.alert('Statement emailed', `The ${periodLabel} statement for unit ${statement.unit} was sent.`)
            }
        } catch (error) {
            Alert.alert(
                'Could not email statement',
                error instanceof Error ? error.message : 'An unexpected error occurred while preparing the statement.'
            )
        } finally {
            setSendingId(null)
        }
    }

    async function prepareStatements () {
        if (isGenerating) return

        setIsGenerating(true)
        try {
            const pdfs = await Promise.all(DEMO_STATEMENTS.map(async statement => {
                const { uri } = await Print.printToFileAsync({
                    html: buildStatementHtml(statement, period),
                })
                return [statement.id, uri] as const
            }))
            setGeneratedPdfs(Object.fromEntries(pdfs))
        } catch (error) {
            Alert.alert(
                'Could not prepare statements',
                error instanceof Error ? error.message : 'An unexpected error occurred while creating the PDFs.'
            )
        } finally {
            setIsGenerating(false)
        }
    }

    function changePeriod (offset: number) {
        if (isGenerating || sendingId) return
        setPeriod(current => getPeriodOffset(current, offset))
        setGeneratedPdfs({})
        setSentIds([])
    }

    function renderManager () {
        const mailedCount = sentIds.length
        const remainingCount = DEMO_STATEMENTS.length - mailedCount

        return (
            <>
                <View style={styles.propertyCard}>
                    <View style={styles.propertyIcon}><Text style={styles.propertyIconText}>H</Text></View>
                    <View style={styles.propertyInfo}>
                        <Text style={styles.propertyName}>Cedar House</Text>
                        <Text style={styles.propertyMeta}>48 homes - Property portfolio</Text>
                    </View>
                    <Text style={styles.chevron}>v</Text>
                </View>

                <View style={styles.periodSelector}>
                    <Pressable
                        accessibilityRole='button'
                        accessibilityLabel='Previous month'
                        disabled={isGenerating || !!sendingId}
                        onPress={() => changePeriod(-1)}
                        style={[styles.monthArrow, (isGenerating || sendingId) && styles.actionButtonDisabled]}
                    >
                        <Text style={styles.monthArrowText}>{'<'}</Text>
                    </Pressable>
                    <View>
                        <Text style={styles.periodCaption}>STATEMENT PERIOD</Text>
                        <Text style={styles.periodText}>{periodLabel}</Text>
                    </View>
                    <Pressable
                        accessibilityRole='button'
                        accessibilityLabel='Next month'
                        disabled={isGenerating || !!sendingId}
                        onPress={() => changePeriod(1)}
                        style={[styles.monthArrow, (isGenerating || sendingId) && styles.actionButtonDisabled]}
                    >
                        <Text style={styles.monthArrowText}>{'>'}</Text>
                    </Pressable>
                </View>

                <View style={styles.summaryCard}>
                    <View style={styles.summaryTopline}>
                        <Text style={styles.summaryEyebrow}>MONTHLY STATEMENTS</Text>
                        <View style={styles.demoBadge}><Text style={styles.demoBadgeText}>DEMO DATA</Text></View>
                    </View>
                    <Text style={styles.summaryTitle}>{generated ? 'Statements are ready' : 'Get your month-end done'}</Text>
                    <Text style={styles.summaryDescription}>
                        {generated
                            ? `${DEMO_STATEMENTS.length} statements prepared for ${periodLabel}.`
                            : 'Prepare clear, itemized statements for residents and email each PDF securely.'}
                    </Text>
                    <View style={styles.summaryMetrics}>
                        <View>
                            <Text style={styles.metricValue}>{DEMO_STATEMENTS.length}</Text>
                            <Text style={styles.metricLabel}>RESIDENTS</Text>
                        </View>
                        <View style={styles.metricDivider} />
                        <View>
                            <Text style={styles.metricValue}>{formatCurrency(totalAmount)}</Text>
                            <Text style={styles.metricLabel}>TOTAL BILLED</Text>
                        </View>
                        <View style={styles.metricDivider} />
                        <View>
                            <Text style={styles.metricValue}>{mailedCount}/{DEMO_STATEMENTS.length}</Text>
                            <Text style={styles.metricLabel}>EMAILED</Text>
                        </View>
                    </View>
                    <ActionButton
                        label={isGenerating
                            ? 'Preparing statement PDFs...'
                            : generated
                                ? 'Statements prepared'
                                : 'Prepare monthly statements'}
                        onPress={prepareStatements}
                        disabled={generated || isGenerating}
                    />
                </View>

                <SectionTitle trailing={`${remainingCount} to email`}>Resident statements</SectionTitle>
                <View style={styles.listCard}>
                    {DEMO_STATEMENTS.map((statement, index) => (
                        <View key={statement.id}>
                            <StatementRow
                                statement={statement}
                                period={period}
                                sending={sendingId === statement.id}
                                ready={generated}
                                sent={sentIds.includes(statement.id)}
                                onSend={() => emailStatement(statement, generatedPdfs[statement.id])}
                            />
                            {index < DEMO_STATEMENTS.length - 1 ? <View style={styles.rowDivider} /> : null}
                        </View>
                    ))}
                </View>
                <Text style={styles.footnote}>
                    Each email is prepared separately with a resident-specific PDF attachment.
                </Text>
            </>
        )
    }

    function renderResident () {
        return (
            <>
                <View style={styles.propertyCard}>
                    <View style={[styles.propertyIcon, styles.residentIcon]}><Text style={styles.propertyIconText}>H</Text></View>
                    <View style={styles.propertyInfo}>
                        <Text style={styles.propertyName}>Cedar House</Text>
                        <Text style={styles.propertyMeta}>Unit {residentStatement.unit} - Resident view</Text>
                    </View>
                </View>
                <View style={styles.residentWelcome}>
                    <Text style={styles.residentGreeting}>Hello, {residentStatement.name.split(' ')[0]}</Text>
                    <Text style={styles.residentSubheading}>Here is your monthly statement.</Text>
                </View>
                <View style={styles.residentBillCard}>
                    <Text style={styles.summaryEyebrow}>STATEMENT PERIOD</Text>
                    <Text style={styles.residentPeriod}>{periodLabel}</Text>
                    <Text style={styles.amountLabel}>TOTAL DUE</Text>
                    <Text style={styles.residentAmount}>{formatCurrency(calculateTotal(residentStatement))}</Text>
                    <View style={styles.duePill}><Text style={styles.duePillText}>Due by the 10th</Text></View>
                </View>
                <SectionTitle trailing='Itemized charges'>Statement details</SectionTitle>
                <View style={styles.listCard}>
                    {residentStatement.lineItems.map((item, index) => (
                        <View key={item.label}>
                            <View style={styles.chargeRow}>
                                <Text style={styles.chargeName}>{item.label}</Text>
                                <Text style={styles.chargeAmount}>{formatCurrency(item.amount)}</Text>
                            </View>
                            {index < residentStatement.lineItems.length - 1 ? <View style={styles.rowDivider} /> : null}
                        </View>
                    ))}
                    <View style={styles.totalRow}>
                        <Text style={styles.totalLabel}>Total due</Text>
                        <Text style={styles.totalAmount}>{formatCurrency(calculateTotal(residentStatement))}</Text>
                    </View>
                </View>
                <ActionButton
                    label={sendingId === residentStatement.id ? 'Preparing PDF...' : 'Email me a copy'}
                    onPress={() => emailStatement(residentStatement)}
                    disabled={sendingId === residentStatement.id}
                />
                <Text style={styles.footnote}>Questions about a charge? Contact your property manager.</Text>
            </>
        )
    }

    return (
        <SafeAreaView style={styles.safeArea}>
            <StatusBar style='dark' />
            <ScrollView contentContainerStyle={styles.screen} showsVerticalScrollIndicator={false}>
                <View style={styles.header}>
                    <View style={styles.brandMark}><Text style={styles.brandMarkText}>c</Text></View>
                    <View style={styles.brandText}>
                        <Text style={styles.brandName}>condo</Text>
                        <Text style={styles.brandCaption}>PROPERTY CARE</Text>
                    </View>
                    <View style={styles.profileAvatar}><Text style={styles.profileAvatarText}>{mode === 'manager' ? 'AM' : 'AC'}</Text></View>
                </View>

                <Text style={styles.screenTitle}>{mode === 'manager' ? 'Good morning, Alex' : 'Your home, in order.'}</Text>
                <Text style={styles.screenSubtitle}>
                    {mode === 'manager' ? 'Your property operations at a glance.' : 'Everything you need to feel at home.'}
                </Text>

                <View style={styles.modeSwitch}>
                    <Pressable
                        accessibilityRole='button'
                        onPress={() => setMode('manager')}
                        style={[styles.modeOption, mode === 'manager' && styles.modeOptionSelected]}
                    >
                        <Text style={[styles.modeText, mode === 'manager' && styles.modeTextSelected]}>Manager</Text>
                    </Pressable>
                    <Pressable
                        accessibilityRole='button'
                        onPress={() => setMode('resident')}
                        style={[styles.modeOption, mode === 'resident' && styles.modeOptionSelected]}
                    >
                        <Text style={[styles.modeText, mode === 'resident' && styles.modeTextSelected]}>Resident</Text>
                    </Pressable>
                </View>

                {mode === 'manager' ? renderManager() : renderResident()}

                <View style={styles.footer}>
                    <Text style={styles.footerText}>CONDO - PROPERTY MANAGEMENT</Text>
                    <Text style={styles.footerDot}>/</Text>
                    <Text style={styles.footerText}>{MONTH_NAMES[period.getMonth()]} {period.getFullYear()}</Text>
                </View>
            </ScrollView>
        </SafeAreaView>
    )
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: COLORS.background,
    },
    screen: {
        paddingHorizontal: 22,
        paddingTop: Platform.OS === 'android' ? 22 : 12,
        paddingBottom: 34,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 29,
    },
    brandMark: {
        width: 42,
        height: 42,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 14,
        backgroundColor: COLORS.dark,
    },
    brandMarkText: {
        color: COLORS.white,
        fontSize: 26,
        fontWeight: '700',
        lineHeight: 31,
    },
    brandText: {
        marginLeft: 10,
    },
    brandName: {
        color: COLORS.ink,
        fontSize: 19,
        fontWeight: '700',
        letterSpacing: -0.5,
    },
    brandCaption: {
        color: COLORS.secondary,
        fontSize: 8,
        fontWeight: '700',
        letterSpacing: 1.6,
        marginTop: 1,
    },
    profileAvatar: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: '#E7E2D9',
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: 'auto',
    },
    profileAvatarText: {
        color: COLORS.ink,
        fontSize: 11,
        fontWeight: '700',
    },
    screenTitle: {
        color: COLORS.ink,
        fontSize: 25,
        fontWeight: '700',
        letterSpacing: -0.8,
    },
    screenSubtitle: {
        color: COLORS.secondary,
        fontSize: 14,
        marginTop: 5,
        marginBottom: 19,
    },
    modeSwitch: {
        flexDirection: 'row',
        padding: 4,
        backgroundColor: '#EAEEE8',
        borderRadius: 13,
        marginBottom: 20,
    },
    modeOption: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
        borderRadius: 10,
    },
    modeOptionSelected: {
        backgroundColor: COLORS.white,
        shadowColor: '#17251F',
        shadowOpacity: 0.06,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 1 },
        elevation: 1,
    },
    modeText: {
        color: COLORS.secondary,
        fontSize: 13,
        fontWeight: '600',
    },
    modeTextSelected: {
        color: COLORS.ink,
    },
    propertyCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.white,
        borderWidth: 1,
        borderColor: COLORS.line,
        borderRadius: 16,
        padding: 13,
        marginBottom: 17,
    },
    propertyIcon: {
        width: 42,
        height: 42,
        borderRadius: 12,
        backgroundColor: '#F2EDE3',
        alignItems: 'center',
        justifyContent: 'center',
    },
    residentIcon: {
        backgroundColor: COLORS.green,
    },
    propertyIconText: {
        color: COLORS.dark,
        fontSize: 24,
        fontWeight: '500',
    },
    propertyInfo: {
        marginLeft: 11,
    },
    propertyName: {
        color: COLORS.ink,
        fontSize: 14,
        fontWeight: '700',
    },
    propertyMeta: {
        color: COLORS.secondary,
        fontSize: 11,
        marginTop: 4,
    },
    chevron: {
        color: COLORS.secondary,
        fontSize: 20,
        marginLeft: 'auto',
        marginRight: 5,
    },
    periodSelector: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 17,
        paddingHorizontal: 5,
    },
    monthArrow: {
        width: 38,
        height: 38,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: COLORS.line,
        borderRadius: 12,
        backgroundColor: COLORS.white,
    },
    monthArrowText: {
        color: COLORS.ink,
        fontSize: 25,
        lineHeight: 28,
    },
    periodCaption: {
        color: COLORS.secondary,
        fontSize: 9,
        fontWeight: '700',
        letterSpacing: 1.4,
        textAlign: 'center',
    },
    periodText: {
        color: COLORS.ink,
        fontSize: 17,
        fontWeight: '700',
        textAlign: 'center',
        marginTop: 3,
    },
    summaryCard: {
        backgroundColor: COLORS.dark,
        borderRadius: 21,
        padding: 19,
        marginBottom: 24,
    },
    summaryTopline: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    summaryEyebrow: {
        color: '#B9D2C4',
        fontSize: 9,
        fontWeight: '700',
        letterSpacing: 1.35,
    },
    demoBadge: {
        backgroundColor: '#315747',
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: 20,
    },
    demoBadgeText: {
        color: '#DDF1E6',
        fontSize: 8,
        fontWeight: '700',
        letterSpacing: 0.8,
    },
    summaryTitle: {
        color: COLORS.white,
        fontSize: 21,
        fontWeight: '700',
        letterSpacing: -0.5,
        marginTop: 14,
    },
    summaryDescription: {
        color: '#CBD8D0',
        fontSize: 12,
        lineHeight: 18,
        marginTop: 6,
    },
    summaryMetrics: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 21,
        marginBottom: 18,
    },
    metricValue: {
        color: COLORS.white,
        fontSize: 16,
        fontWeight: '700',
    },
    metricLabel: {
        color: '#A8C1B3',
        fontSize: 8,
        fontWeight: '700',
        letterSpacing: 0.7,
        marginTop: 5,
    },
    metricDivider: {
        width: 1,
        height: 31,
        backgroundColor: '#456354',
    },
    actionButton: {
        minHeight: 47,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 16,
        borderRadius: 13,
        backgroundColor: '#CDE8D8',
    },
    actionButtonSecondary: {
        backgroundColor: COLORS.white,
        borderWidth: 1,
        borderColor: COLORS.line,
    },
    actionButtonDisabled: {
        opacity: 0.7,
    },
    actionButtonText: {
        color: '#183B2D',
        fontSize: 13,
        fontWeight: '700',
    },
    actionButtonTextSecondary: {
        color: COLORS.ink,
    },
    sectionTitleRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        marginBottom: 11,
    },
    sectionTitle: {
        color: COLORS.ink,
        fontSize: 16,
        fontWeight: '700',
        letterSpacing: -0.2,
    },
    sectionTrailing: {
        color: COLORS.secondary,
        fontSize: 11,
        fontWeight: '600',
    },
    listCard: {
        paddingHorizontal: 14,
        backgroundColor: COLORS.white,
        borderWidth: 1,
        borderColor: COLORS.line,
        borderRadius: 17,
    },
    statementRow: {
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 70,
    },
    personAvatar: {
        width: 38,
        height: 38,
        borderRadius: 13,
        backgroundColor: '#F1EEE7',
        alignItems: 'center',
        justifyContent: 'center',
    },
    personAvatarText: {
        color: '#6A5948',
        fontSize: 10,
        fontWeight: '700',
    },
    statementInfo: {
        flex: 1,
        marginLeft: 10,
    },
    personName: {
        color: COLORS.ink,
        fontSize: 12,
        fontWeight: '700',
    },
    personMeta: {
        color: COLORS.secondary,
        fontSize: 10,
        marginTop: 4,
    },
    sendButton: {
        minWidth: 53,
        minHeight: 32,
        paddingHorizontal: 10,
        borderRadius: 10,
        backgroundColor: COLORS.green,
        alignItems: 'center',
        justifyContent: 'center',
    },
    sendButtonText: {
        color: COLORS.greenDark,
        fontSize: 10,
        fontWeight: '700',
    },
    rowDivider: {
        height: 1,
        marginLeft: 48,
        backgroundColor: COLORS.line,
    },
    footnote: {
        color: COLORS.secondary,
        fontSize: 11,
        lineHeight: 17,
        textAlign: 'center',
        marginTop: 13,
        marginBottom: 9,
    },
    residentWelcome: {
        marginTop: 4,
        marginBottom: 18,
    },
    residentGreeting: {
        color: COLORS.ink,
        fontSize: 21,
        fontWeight: '700',
    },
    residentSubheading: {
        color: COLORS.secondary,
        fontSize: 13,
        marginTop: 5,
    },
    residentBillCard: {
        backgroundColor: COLORS.dark,
        borderRadius: 21,
        padding: 20,
        marginBottom: 24,
    },
    residentPeriod: {
        color: COLORS.white,
        fontSize: 19,
        fontWeight: '700',
        marginTop: 6,
    },
    amountLabel: {
        color: '#B9D2C4',
        fontSize: 9,
        fontWeight: '700',
        letterSpacing: 1.3,
        marginTop: 24,
    },
    residentAmount: {
        color: COLORS.white,
        fontSize: 34,
        fontWeight: '700',
        letterSpacing: -1,
        marginTop: 4,
    },
    duePill: {
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 20,
        backgroundColor: '#315747',
        marginTop: 11,
    },
    duePillText: {
        color: '#DDF1E6',
        fontSize: 10,
        fontWeight: '600',
    },
    chargeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 48,
    },
    chargeName: {
        color: COLORS.ink,
        fontSize: 12,
    },
    chargeAmount: {
        color: COLORS.ink,
        fontSize: 12,
        fontWeight: '600',
    },
    totalRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 53,
        borderTopWidth: 1,
        borderTopColor: COLORS.line,
        marginTop: 2,
    },
    totalLabel: {
        color: COLORS.ink,
        fontSize: 12,
        fontWeight: '700',
    },
    totalAmount: {
        color: COLORS.ink,
        fontSize: 14,
        fontWeight: '700',
    },
    pressed: {
        opacity: 0.78,
    },
    footer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 22,
    },
    footerText: {
        color: '#859088',
        fontSize: 8,
        fontWeight: '600',
        letterSpacing: 0.65,
    },
    footerDot: {
        color: '#A8B0AA',
        fontSize: 9,
        marginHorizontal: 7,
    },
})
